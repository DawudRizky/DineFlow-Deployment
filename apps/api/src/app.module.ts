import { RecoveryService } from "./auth/recovery.service";
import { AccountMailWorker } from "./auth/account-mail.worker";
import { FeedbackService } from "./feedback/feedback.service";
import { CaptchaService } from "./feedback/captcha.service";
import { FeedbackController } from "./feedback/feedback.controller";
import { PlatformService } from "./platform/platform.service";
import { PlatformController, AccountActivationController, AccountRequestController } from "./platform/platform.controller";
import { PublicAssetStorage } from "./core/asset-storage";
import { PublicAssetsController } from "./uploads/public-assets.controller";
import { HomepageService } from "./storefront/homepage.service";
import { HomepageController } from "./storefront/homepage.controller";
import { InvitationsService } from "./workspaces/invitations.service";
import {
  InvitationsController,
  InvitationAcceptanceController,
} from "./workspaces/invitations.controller";
import { OnboardingService } from "./workspaces/onboarding.service";
import { OnboardingController } from "./workspaces/onboarding.controller";
import { PublicModuleGuard } from "./workspaces/public-module.guard";
import { FinanceService } from "./finance/finance.service";
import { FinanceController } from "./finance/finance.controller";
import { RefundsService } from "./finance/refunds.service";
import { EvidenceController } from "./finance/evidence.controller";
import { ReportsController } from "./finance/reports.controller";
import { ReportsService } from "./finance/reports.service";
import { WorkspacesService } from "./workspaces/workspaces.service";
import { WorkspacesController } from "./workspaces/workspaces.controller";
import { Controller, Get, Global, Module } from "@nestjs/common";
import { AdminController } from "./admin/admin.controller";
import { AdminService } from "./admin/admin.service";
import { AuthService, StaffGuard } from "./auth/auth";
import { AuthController } from "./auth/auth.controller";
import { BillingService } from "./billing/billing.service";
import { CatalogService } from "./catalog/catalog.service";
import { Commands } from "./core/commands";
import { OutboxWakeup } from "./core/outbox-wakeup";
import { Database } from "./core/database";
import { KitchenController } from "./kitchen/kitchen.controller";
import { OrdersService } from "./orders/orders.service";
import { PosController } from "./pos/pos.controller";
import { PrintingController } from "./printing/printing.controller";
import { PrintingService } from "./printing/printing.service";
import { PublicController } from "./public/public.controller";
import { OutboxWorker, Realtime } from "./realtime/realtime";
import { TablesService } from "./tables/tables.service";
import { UploadsController } from "./uploads/uploads.controller";
@Global()
@Module({
  providers: [
    { provide: Database, useFactory: () => new Database() },
    Commands, OutboxWakeup, AuthService, StaffGuard,
    { provide: PublicAssetStorage, useFactory: () => new PublicAssetStorage() },
  ],
  exports: [Database, Commands, OutboxWakeup, AuthService, StaffGuard, PublicAssetStorage],
})
class CoreModule {}
@Module({
  providers: [CatalogService, TablesService, HomepageService],
  exports: [CatalogService, TablesService, HomepageService],
})
class CatalogTablesModule {}
@Module({
  imports: [CatalogTablesModule],
  providers: [OrdersService],
  exports: [OrdersService],
})
class OrdersModule {}
@Controller("health")
class HealthController {
  constructor(private readonly db: Database, private readonly storage: PublicAssetStorage) {}
  @Get("live") live() {
    return { status: "ok" };
  }
  @Get("ready") async ready() {
    await this.db.$queryRaw`SELECT 1`;
    await this.storage.ready();
    return { status: "ok" };
  }
}
@Module({
  imports: [CoreModule, CatalogTablesModule, OrdersModule],
  controllers: [
    FeedbackController,
    PlatformController, AccountActivationController, AccountRequestController,
    PublicAssetsController,
    HomepageController,
    OnboardingController,
    InvitationsController,
    InvitationAcceptanceController,
    FinanceController,
    EvidenceController,
    ReportsController,
    WorkspacesController,
    HealthController,
    AuthController,
    PublicController,
    PosController,
    KitchenController,
    PrintingController,
    AdminController,
    UploadsController,
  ],
  providers: [
    AccountMailWorker, FeedbackService, CaptchaService,
    PlatformService,
    PublicModuleGuard,
    RecoveryService,
    InvitationsService,
    OnboardingService,
    FinanceService,
    RefundsService,
    ReportsService,
    WorkspacesService,
    BillingService,
    PrintingService,
    AdminService,
    Realtime,
    OutboxWorker,
  ],
})
export class AppModule {}
