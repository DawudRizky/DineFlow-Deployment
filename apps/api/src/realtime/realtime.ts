import { hasPermission } from "@dineflow/contracts";
import { outletRoom, guestRoom } from "./rooms";
import { authCookies } from "../auth/identity-policy";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import { AuthService } from "../auth/auth";
import { resolveGuest } from "../auth/guest-identity";
import { Database } from "../core/database";
import { isTrustedOrigin } from "../core/origins";
import { samplePerformance } from "../core/performance";
import { OutboxWakeup } from "../core/outbox-wakeup";
@WebSocketGateway({ path: "/socket.io", cors: false })
export class Realtime implements OnGatewayConnection {
  @WebSocketServer() server!: Server;
  constructor(
    private readonly auth: AuthService,
    private readonly db: Database,
  ) {}
  async handleConnection(socket: Socket) {
    try {
      if (!isTrustedOrigin(socket.handshake.headers.origin)) {
        socket.disconnect();
        return;
      }
      const cookies = Object.fromEntries(
        (socket.handshake.headers.cookie ?? "")
          .split(";")
          .map((c) => c.trim().split("=")),
      );
      const identity = await this.auth.identity(cookies[authCookies.staff]);
      if (identity) {
        socket.data.staffToken = cookies[authCookies.staff];
        socket.data.outletId = identity.outletId;
        await socket.join(outletRoom(identity.outletId));
        return;
      }
      const guest = await resolveGuest(this.db, cookies[authCookies.guest]);
      if (guest) await socket.join(guestRoom(guest.id));
      else socket.disconnect();
    } catch {
      socket.disconnect();
    }
  }
}
@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setTimeout>;
  private running = false;
  private busy = false;
  private wakeRequested = false;
  private unsubscribe?: () => void;
  constructor(
    private readonly db: Database,
    private readonly live: Realtime,
    private readonly auth: AuthService,
    private readonly wakeup: OutboxWakeup,
  ) {}
  onModuleInit() {
    this.running = true;
    this.unsubscribe = this.wakeup.subscribe(() => {
      if (this.wakeRequested) return;
      this.wakeRequested = true;
      if (!this.busy) this.schedule(25);
    });
    this.schedule(500);
  }
  onModuleDestroy() {
    this.running = false;
    this.unsubscribe?.();
    clearTimeout(this.timer);
  }
  private schedule(delay: number) {
    if (!this.running) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      this.wakeRequested = false;
      const hadWork = await this.flush();
      this.schedule(this.wakeRequested ? 25 : hadWork ? 500 : Math.min(Math.max(delay, 500) * 2, 1000));
    }, delay);
  }
  async flush() {
    if (this.busy || !this.live.server) return;
    this.busy = true;
    try {
      const rows = await this.db.outbox.findMany({
        where: { deliveredAt: null },
        orderBy: { createdAt: "asc" },
        take: 100,
      });
      const sampled = rows.length > 0 && samplePerformance();
      const started = performance.now();
      const oldestAgeMs = sampled ? Date.now() - rows[0].createdAt.getTime() : 0;
      for (const row of rows) {
        const payload = {
          eventId: row.id,
          type: row.type,
          entityId: row.entityId,
        };
        const sockets = await this.live.server
          .in(outletRoom(row.outletId))
          .fetchSockets();
        for (const socket of sockets) {
          const identity = await this.auth.identity(socket.data.staffToken);
          if (!identity || identity.outletId !== row.outletId)
            socket.disconnect();
          else if (
            !row.type.startsWith("finance.") ||
            (hasPermission(identity, "finance.read") &&
              identity.accountScope === "ALL")
          )
            socket.emit("change", payload);
        }
        if (row.guestId)
          this.live.server.to(guestRoom(row.guestId)).emit("change", payload);
        await this.db.outbox.update({
          where: { id: row.id },
          data: { deliveredAt: new Date() },
        });
      }
      if (sampled) console.info(JSON.stringify({
        event: "outbox.performance",
        rows: rows.length,
        oldestAgeMs,
        dispatchMs: Math.round(performance.now() - started),
      }));
      return rows.length > 0;
    } catch {
      console.error("outbox temporarily unavailable");
    } finally {
      this.busy = false;
    }
  }
}
