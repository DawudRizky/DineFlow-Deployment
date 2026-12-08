// Memory only. Epochs prevent requests started before a security boundary from
// repopulating the cache after logout, outlet changes or permission changes.
export class CacheInvalidatedError extends Error {
  constructor() { super("Workspace berubah. Muat ulang data."); }
}
export class ResourceCache {
  private epoch = 0;
  private scope = "";
  private values = new Map<string, { value: unknown; until: number }>();
  private pending = new Map<string, Promise<unknown>>();
  private listeners = new Set<(reload: boolean, hide: boolean) => void>();
  subscribe = (listener: (reload: boolean, hide: boolean) => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  clear(reload = true, notify = true, hide = true) {
    this.epoch++;
    this.values.clear();
    this.pending.clear();
    if (notify) this.listeners.forEach(listener => listener(reload, hide));
  }
  setScope(scope: string) {
    if (scope === this.scope) return;
    const established = !!this.scope;
    this.scope = scope;
    if (established) this.clear();
  }
  async read<T>(key: string, ttl: number, load: () => Promise<T>, fresh = false): Promise<T> {
    const cached = this.values.get(key);
    if (!fresh && cached && cached.until > Date.now()) return cached.value as T;
    const existing = this.pending.get(key);
    if (existing) return existing as Promise<T>;
    const epoch = this.epoch;
    const promise = load().then(value => {
      if (epoch !== this.epoch) throw new CacheInvalidatedError();
      if (ttl > 0) {
        this.values.delete(key);
        this.values.set(key, { value, until: Date.now() + ttl });
        if (this.values.size > 100) this.values.delete(this.values.keys().next().value!);
      }
      return value;
    }).finally(() => {
      if (this.pending.get(key) === promise) this.pending.delete(key);
    });
    this.pending.set(key, promise);
    return promise;
  }
}
export const resourceCache = new ResourceCache();
