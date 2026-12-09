import {
  Injectable,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { Prisma } from "../generated/prisma/client";
import {
  defaultHomepage,
  homepageSchema,
  storefrontEnabled,
  type HomepageConfig,
  type homepageCommandSchema,
  type z,
} from "@dineflow/contracts";
import { Database } from "../core/database";
import { audit, ensure, event } from "../core/commands";
import type { Identity } from "../auth/auth";
import { requireOutletOwner } from "../workspaces/owner-access";
import { requireBusinessImages } from "../uploads/image-ownership";

@Injectable()
export class HomepageService {
  private cache = new Map<string, { config: HomepageConfig; until: number }>();
  private epoch = 0;
  constructor(private readonly db: Database) {}
  private async owner(tx: Prisma.TransactionClient, user: Identity) {
    await requireOutletOwner(tx, user);
    const outlet = await tx.outlet.findUniqueOrThrow({
      where: { id: user.outletId },
      include: { organization: true },
    });
    if (!storefrontEnabled(outlet.organization.modules))
      throw new ForbiddenException("Modul storefront tidak aktif");
    return outlet.organizationId;
  }
  async read(user: Identity) {
    return this.db.$transaction(async (tx) => {
      const organizationId = await this.owner(tx, user);
      const state = await tx.homepage.findUnique({ where: { organizationId } });
      return {
        draft: homepageSchema.parse(state?.draft ?? defaultHomepage()),
        published: homepageSchema.parse(state?.published ?? defaultHomepage()),
        revision: state?.revision ?? 0,
        publishedRevision: state?.publishedRevision ?? 0,
        canRestore: !!state?.previous,
      };
    });
  }
  private async validate(
    tx: Prisma.TransactionClient,
    user: Identity,
    organizationId: string,
    config: HomepageConfig,
  ) {
    await requireBusinessImages(tx, organizationId, config.sections.map(section => section.imageKey));
    const ids = [...new Set(config.sections.flatMap((s) => s.productIds))];
    if (ids.length)
      ensure(
        (await tx.menuItem.count({
          where: {
            id: { in: ids },
            outletId: user.outletId,
            archived: false,
            category: { active: true },
          },
        })) === ids.length,
        "Pilih produk aktif dari outlet ini",
      );
  }
  async change(user: Identity, input: z.infer<typeof homepageCommandSchema>) {
    const result = await this.db.serial(async (tx) => {
      const organizationId = await this.owner(tx, user);
      const state = await tx.homepage.findUnique({ where: { organizationId } });
      if ((state?.revision ?? 0) !== input.revision)
        throw new ConflictException(
          "Homepage telah berubah. Muat ulang sebelum menyimpan.",
        );
      const draft =
        input.action === "reset"
          ? defaultHomepage()
          : homepageSchema.parse(
              input.config ?? state?.draft ?? defaultHomepage(),
            );
      if (input.action === "restore")
        ensure(state?.previous, "Belum ada publikasi sebelumnya");
      const config =
        input.action === "restore"
          ? homepageSchema.parse(state!.previous)
          : draft;
      await this.validate(tx, user, organizationId, config);
      const publish = input.action === "publish" || input.action === "restore";
      const publication = publish
        ? {
            published: config,
            previous: state?.published ?? defaultHomepage(),
            publishedRevision: (state?.publishedRevision ?? 0) + 1,
          }
        : {};
      await tx.homepage.upsert({
        where: { organizationId },
        create: { organizationId, draft, revision: 1, ...publication },
        update: { draft, revision: { increment: 1 }, ...publication },
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        `homepage.${input.action}`,
        organizationId,
      );
      if (publish)
        await event(tx, user.outletId, "storefront.published", organizationId);
      return { organizationId, revision: (state?.revision ?? 0) + 1, publish };
    });
    if (result.publish) {
      this.cache.delete(result.organizationId);
      this.epoch++;
    }
    return { revision: result.revision };
  }
  async published(organizationId: string) {
    const cached = this.cache.get(organizationId);
    if (cached && cached.until > Date.now()) return cached.config;
    const epoch = this.epoch;
    const state = await this.db.homepage.findUnique({
      where: { organizationId },
      select: { published: true },
    });
    const config = homepageSchema.parse(state?.published ?? defaultHomepage());
    if (epoch !== this.epoch) return config;
    this.cache.delete(organizationId);
    this.cache.set(organizationId, { config, until: Date.now() + 20000 });
    if (this.cache.size > 100)
      this.cache.delete(this.cache.keys().next().value!);
    return config;
  }
}
