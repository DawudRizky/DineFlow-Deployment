import { Injectable } from "@nestjs/common";
import type { Prisma } from "../generated/prisma/client";
import {
  businessDate,
  onboardingIdentitySchema,
  onboardingDraftSchema,
  onboardingAccountsSchema,
  onboardingModulesSchema,
  moduleConfigSchema,
  z,
} from "@dineflow/contracts";
import { Database } from "../core/database";
import { Commands, audit, ensure } from "../core/commands";
import { jsonSnapshot } from "../core/snapshot";
import type { Identity } from "../auth/auth";
import { FinanceService } from "../finance/finance.service";
import { requireOutletOwner } from "./owner-access";
@Injectable()
export class OnboardingService {
  constructor(
    private readonly db: Database,
    private readonly commands: Commands,
    private readonly finance: FinanceService,
  ) {}
  async get(user: Identity) {
    const outlet = await this.db.outlet.findUniqueOrThrow({
      where: { id: user.outletId },
      include: {
        organization: true,
        onboarding: true,
        accounts: {
          where: { active: true, type: { not: "COUNTERPART" } },
          select: { id: true, name: true, type: true },
        },
      },
    });
    const state = outlet.onboarding;
    const org = outlet.organization;
    return {
      step: state?.step ?? 4,
      revision: state?.revision ?? 0,
      completedAt: state?.completedAt ?? null,
      draft: {
        accounts:
          onboardingDraftSchema
            .omit({ revision: true })
            .partial()
            .parse(state?.draft ?? {}).accounts ?? [],
      },
      business: {
        name: org.name,
        businessType: org.businessType,
        tagline: org.tagline,
        description: org.description,
        modules: org.modules,
      },
      outletName: outlet.name,
      accounts: outlet.accounts,
    };
  }
  async state(
    tx: Prisma.TransactionClient,
    user: Identity,
    revision: number,
    step: number,
  ) {
    await requireOutletOwner(tx, user);
    const state = await tx.onboardingState.findUnique({
      where: { outletId: user.outletId },
    });
    ensure(
      state && !state.completedAt && state.step === step,
      "Tahap pengaturan sudah berubah. Muat ulang untuk melanjutkan",
    );
    ensure(
      state.revision === revision,
      "Draf berubah di perangkat lain. Muat ulang sebelum menyimpan",
    );
    return state;
  }
  async identity(
    user: Identity,
    input: z.infer<typeof onboardingIdentitySchema>,
  ) {
    return this.db.serial(async (tx) => {
      await this.state(tx, user, input.revision, 0);
      const outlet = await tx.outlet.findUniqueOrThrow({
        where: { id: user.outletId },
      });
      await tx.organization.update({
        where: { id: outlet.organizationId },
        data: {
          name: input.name,
          businessType: input.businessType,
          tagline: input.tagline,
          description: input.description,
        },
      });
      await tx.outlet.update({
        where: { id: user.outletId },
        data: { name: input.outletName },
      });
      await tx.onboardingState.update({
        where: { outletId: user.outletId },
        data: { step: 1, revision: { increment: 1 } },
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        "onboarding.identity",
        user.outletId,
      );
      return { ok: true };
    });
  }
  async draft(user: Identity, input: z.infer<typeof onboardingDraftSchema>) {
    return this.db.serial(async (tx) => {
      await this.state(tx, user, input.revision, 1);
      await tx.onboardingState.update({
        where: { outletId: user.outletId },
        data: {
          draft: jsonSnapshot({ accounts: input.accounts }),
          revision: { increment: 1 },
        },
      });
      return { ok: true };
    });
  }
  accounts(
    user: Identity,
    input: z.infer<typeof onboardingAccountsSchema>,
    key?: string,
  ) {
    return this.commands.run(
      `${user.id}:${user.outletId}:onboarding.accounts`,
      key,
      input,
      async (tx) => {
        await this.state(tx, user, input.revision, 1);
        if (input.mode === "EXISTING")
          ensure(
            await tx.financialAccount.count({
              where: {
                outletId: user.outletId,
                active: true,
                type: { not: "COUNTERPART" },
              },
            }),
            "Buat minimal satu akun keuangan aktif",
          );
        else {
          ensure(
            input.accounts.length > 0,
            "Tambahkan minimal satu akun keuangan",
          );
          for (const draft of input.accounts) {
            const range = this.finance.range(
              draft.openingDate,
              draft.openingDate,
            );
            ensure(
              draft.openingDate <= businessDate(),
              "Saldo awal tidak boleh bertanggal masa depan",
            );
            const account = await this.finance.provisionAccount(tx, user, {
              name: draft.name,
              type: draft.type,
            });
            if (draft.openingBalance)
              await this.finance.post(tx, user, {
                classification: "OPENING",
                accountId: account.id,
                amount: draft.openingBalance,
                fee: 0,
                reference: "ONBOARDING",
                description: `Saldo awal ${draft.name}`,
                effectiveAt:
                  draft.openingDate === businessDate()
                    ? new Date().toISOString()
                    : range.end.toISOString(),
              });
          }
        }
        await tx.onboardingState.update({
          where: { outletId: user.outletId },
          data: {
            step: 2,
            draft: jsonSnapshot({ accounts: [] }),
            revision: { increment: 1 },
          },
        });
        await audit(
          tx,
          user.outletId,
          user.id,
          "onboarding.accounts",
          user.outletId,
        );
        return { ok: true };
      },
    );
  }
  modules(user: Identity, input: z.infer<typeof onboardingModulesSchema>) {
    return this.db.serial(async (tx) => {
      await this.state(tx, user, input.revision, 2);
      const outlet = await tx.outlet.findUniqueOrThrow({
        where: { id: user.outletId },
      });
      await tx.organization.update({
        where: { id: outlet.organizationId },
        data: { modules: input.modules },
      });
      await tx.onboardingState.update({
        where: { outletId: user.outletId },
        data: { step: 3, revision: { increment: 1 } },
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        "onboarding.modules",
        user.outletId,
      );
      return { ok: true };
    });
  }
  complete(user: Identity, revision: number) {
    return this.db.serial(async (tx) => {
      await this.state(tx, user, revision, 3);
      const outlet = await tx.outlet.findUniqueOrThrow({
        where: { id: user.outletId },
        include: { organization: true },
      });
      moduleConfigSchema.parse(outlet.organization.modules);
      ensure(
        await tx.financialAccount.count({
          where: {
            outletId: user.outletId,
            active: true,
            type: { not: "COUNTERPART" },
          },
        }),
        "Buat minimal satu akun keuangan aktif",
      );
      await tx.onboardingState.update({
        where: { outletId: user.outletId },
        data: { step: 4, completedAt: new Date(), revision: { increment: 1 } },
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        "onboarding.complete",
        user.outletId,
      );
      return { ok: true };
    });
  }
}
