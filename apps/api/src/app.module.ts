import { Controller, Get, Global, Module } from "@nestjs/common";
import { AdminController } from "./admin/admin.controller";
import { AdminService } from "./admin/admin.service";
import { AuthService, StaffGuard } from "./auth/auth";
import { AuthController } from "./auth/auth.controller";
import { BillingService } from "./billing/billing.service";
import { CatalogService } from "./catalog/catalog.service";
import { Commands } from "./core/commands";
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
  providers: [Database, Commands, AuthService, StaffGuard],
  exports: [Database, Commands, AuthService, StaffGuard],
})
class CoreModule {}
@Module({
  providers: [CatalogService, TablesService],
  exports: [CatalogService, TablesService],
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
  constructor(private readonly db: Database) {}
  @Get("live") live() {
    return { status: "ok" };
  }
  @Get("ready") async ready() {
    await this.db.$queryRaw`SELECT 1`;
    return { status: "ok" };
  }
}
@Module({
  imports: [CoreModule, CatalogTablesModule, OrdersModule],
  controllers: [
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
    BillingService,
    PrintingService,
    AdminService,
    Realtime,
    OutboxWorker,
  ],
})
export class AppModule {}
