import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { homepageCommandSchema } from "@dineflow/contracts";
import { Identity, Roles, Staff, StaffGuard } from "../auth/auth";
import { parse } from "../core/http";
import { HomepageService } from "./homepage.service";
import { CatalogService } from "../catalog/catalog.service";
@Controller("storefront")
@UseGuards(StaffGuard)
@Roles("OWNER")
export class HomepageController {
  constructor(
    private readonly homepage: HomepageService,
    private readonly catalog: CatalogService,
  ) {}
  @Get() async read(@Staff() user: Identity) {
    const state = await this.homepage.read(user);
    const { homepage: _published, ...catalog } = await this.catalog.publicCatalog({ id: user.outletId });
    return { ...state, catalog };
  }
  @Post() change(@Staff() user: Identity, @Body() body: unknown) {
    return this.homepage.change(user, parse(homepageCommandSchema, body));
  }
}
