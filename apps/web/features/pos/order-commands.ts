import {
  kitchenStatusChangeSchema,
  statusChangeSchema,
  type OrderStatus,
} from "@dineflow/contracts";
import { mutate } from "../../lib/api";

export function changeOrderStatus(
  id: string,
  status: OrderStatus,
  reason?: string,
  kitchen = false,
) {
  const body = kitchen
    ? kitchenStatusChangeSchema.parse({ status })
    : statusChangeSchema.parse({ status, ...(reason ? { reason } : {}) });
  return mutate(`${kitchen ? "/kitchen" : "/pos/orders"}/${id}/status`, body);
}
