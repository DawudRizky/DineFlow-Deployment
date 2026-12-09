import type {
  KitchenOrder,
  KitchenOrderLine,
  OrderStatus,
} from "@dineflow/contracts";
import type { OrderLine } from "../generated/prisma/client";
export function kitchenLines(lines: OrderLine[]): KitchenOrderLine[] {
  return lines.map((line) => ({
    id: line.id,
    name: line.name,
    quantity: line.quantity,
    note: line.note,
    modifiers: (line.modifiers as { name: string }[]).map((modifier) => ({
      name: modifier.name,
    })),
  }));
}
export function kitchenOrder(order: {
  id: string;
  number: string;
  status: string;
  createdAt: Date;
  session: KitchenOrder["session"];
  lines: OrderLine[];
}): KitchenOrder {
  return {
    id: order.id,
    number: order.number,
    status: order.status as OrderStatus,
    createdAt: order.createdAt.toISOString(),
    session: order.session,
    lines: kitchenLines(order.lines),
  };
}
