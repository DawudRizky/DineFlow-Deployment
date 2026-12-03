"use client";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { mutate } from "../../lib/api";
import { useAction } from "../../lib/hooks";
import { ErrorMessage } from "../../components/ui";

export function NewSaleButton() {
  const router = useRouter();
  const action = useAction();
  const requestKey = useRef(crypto.randomUUID());
  return (
    <div>
      <button
        className="button"
        disabled={action.busy}
        onClick={() =>
          void action.run(async () => {
            const result = await mutate<{ session: { id: string } }>(
              "/pos/sessions/takeaway",
              {},
              requestKey.current,
            );
            router.push(`/pos/tables/${result.session.id}`);
          })
        }
      >
        <Plus size={18} /> {action.busy ? "Membuka…" : "Penjualan baru"}
      </button>
      <ErrorMessage message={action.error} />
    </div>
  );
}
