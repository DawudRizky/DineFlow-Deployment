import { EventEmitter } from "node:events";
import { Injectable } from "@nestjs/common";

@Injectable()
export class OutboxWakeup {
  private readonly events = new EventEmitter();

  notify() {
    this.events.emit("committed");
  }

  subscribe(listener: () => void) {
    this.events.on("committed", listener);
    return () => { this.events.off("committed", listener); };
  }
}
