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
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  constructor(
    private readonly db: Database,
    private readonly live: Realtime,
  ) {}
  onModuleInit() {
    this.timer = setInterval(() => void this.flush(), 500);
  }
  onModuleDestroy() {
    clearInterval(this.timer);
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
      for (const row of rows) {
        const payload = {
          eventId: row.id,
          type: row.type,
          entityId: row.entityId,
        };
        this.live.server.to(outletRoom(row.outletId)).emit("change", payload);
        if (row.guestId)
          this.live.server.to(guestRoom(row.guestId)).emit("change", payload);
        await this.db.outbox.update({
          where: { id: row.id },
          data: { deliveredAt: new Date() },
        });
      }
    } catch {
      console.error("outbox temporarily unavailable");
    } finally {
      this.busy = false;
    }
  }
}
