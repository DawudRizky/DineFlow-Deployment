import { z } from "zod";
import { roles } from "./workflow";
import { accountSchema, financialAmount, moduleConfigSchema } from "./finance";
import { invitationAccessSchema } from "./permissions";
export const secretTokenSchema = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
export const invitationSchema = z
  .object({
    email: z.string().trim().email().max(200),
    role: z.enum(roles),
    access: invitationAccessSchema.optional(),
  })
  .strict();
export const inspectInvitationSchema = z
  .object({ token: secretTokenSchema })
  .strict();
export const acceptInvitationSchema = inspectInvitationSchema
  .extend({
    name: z.string().trim().min(1).max(80).optional(),
    password: z.string().min(1).max(200).optional(),
  })
  .strict();
export const forgotPasswordSchema = z
  .object({ email: z.string().trim().email().max(200) })
  .strict();
export const resetPasswordSchema = z
  .object({ token: secretTokenSchema, password: z.string().min(12).max(200) })
  .strict();
export const onboardingAccountSchema = accountSchema
  .extend({
    openingBalance: financialAmount.or(z.literal(0)),
    openingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict();
export const onboardingDraftSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    accounts: z.array(onboardingAccountSchema).max(10),
  })
  .strict();
export const onboardingIdentitySchema = z
  .object({
    revision: z.number().int().nonnegative(),
    name: z.string().trim().min(1).max(100),
    businessType: z.string().trim().min(1).max(50),
    outletName: z.string().trim().min(1).max(100),
    tagline: z.string().trim().max(180),
    description: z.string().max(1000),
  })
  .strict();
export const onboardingAccountsSchema = onboardingDraftSchema
  .extend({ mode: z.enum(["CREATE", "EXISTING"]) })
  .strict();
export const onboardingModulesSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    modules: moduleConfigSchema,
  })
  .strict();
export const onboardingFinishSchema = z
  .object({ revision: z.number().int().nonnegative() })
  .strict();
export interface InvitationView {
  id: string;
  email: string;
  role: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
}
export interface InvitationPreview {
  email: string;
  role: string;
  businessName: string;
  outletName: string;
  existingAccount: boolean;
}
export interface OnboardingView {
  step: number;
  revision: number;
  completedAt: string | null;
  draft: { accounts: z.infer<typeof onboardingAccountSchema>[] };
  business: {
    name: string;
    businessType: string;
    tagline: string;
    description: string;
    modules: string[];
  };
  outletName: string;
  accounts: { id: string; name: string; type: string }[];
}
