import {
  Body,
  Controller,
  Get,
  Headers,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  onboardingIdentitySchema,
  onboardingDraftSchema,
  onboardingAccountsSchema,
  onboardingModulesSchema,
  onboardingFinishSchema,
} from "@dineflow/contracts";
import { Staff, StaffGuard, Roles, Identity } from "../auth/auth";
import { parse } from "../core/http";
import { OnboardingService } from "./onboarding.service";
@Controller("onboarding")
@UseGuards(StaffGuard)
@Roles("OWNER")
export class OnboardingController {
  constructor(private readonly service: OnboardingService) {}
  @Get() get(@Staff() user: Identity) {
    return this.service.get(user);
  }
  @Post("identity") identity(@Staff() user: Identity, @Body() body: unknown) {
    return this.service.identity(user, parse(onboardingIdentitySchema, body));
  }
  @Patch("draft") draft(@Staff() user: Identity, @Body() body: unknown) {
    return this.service.draft(user, parse(onboardingDraftSchema, body));
  }
  @Post("accounts") accounts(
    @Staff() user: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.service.accounts(
      user,
      parse(onboardingAccountsSchema, body),
      key,
    );
  }
  @Post("modules") modules(@Staff() user: Identity, @Body() body: unknown) {
    return this.service.modules(user, parse(onboardingModulesSchema, body));
  }
  @Post("complete") complete(@Staff() user: Identity, @Body() body: unknown) {
    return this.service.complete(
      user,
      parse(onboardingFinishSchema, body).revision,
    );
  }
}
