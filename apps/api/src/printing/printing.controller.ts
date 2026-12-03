import { id, staffPermissions, printOutcomeSchema } from "@dineflow/contracts";
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Identity, Roles, Staff, StaffGuard } from "../auth/auth";
import { parse } from "../core/http";
import { PrintingService } from "../printing/printing.service";
@Controller("printing")
@UseGuards(StaffGuard)
@Roles(...staffPermissions.pos)
export class PrintingController {
  constructor(private readonly printing: PrintingService) {}
  @Get(":type/:id") get(
    @Staff() u: Identity,
    @Param("type") type: string,
    @Param("id") v: string,
  ) {
    return this.printing.document(u, type, parse(id, v));
  }
  @Post(":type/:id/attempts") attempt(
    @Staff() u: Identity,
    @Param("type") type: string,
    @Param("id") v: string,
  ) {
    return this.printing.attempt(u, type, parse(id, v));
  }
  @Patch("attempts/:id") outcome(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.printing.outcome(
      u,
      parse(id, v),
      parse(printOutcomeSchema, body).status,
    );
  }
}
