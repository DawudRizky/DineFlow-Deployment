"use client";
import {
  money,
  orderLimits,
  orderSchema,
  quoteSelection,
  type MenuItem,
} from "@dineflow/contracts";
import { X } from "lucide-react";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { Field } from "../../components/ui";
import type { CartSelection } from "./cart";
export function VariantDialog({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItem;
  onClose: () => void;
  onAdd: (selection: CartSelection) => void;
}) {
  const [options, setOptions] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(orderLimits.minQuantity);
  const [note, setNote] = useState("");
  const valid = quoteSelection(item, options).ok;
  return (
    <Dialog label={item.name} onClose={onClose}>
      <button
        className="modal-close icon-button"
        aria-label="Tutup pilihan"
        onClick={onClose}
      >
        <X />
      </button>
      <span className="eyebrow">SESUAI SELERAMU</span>
      <h2 id="item-title">{item.name}</h2>
      <p>{item.description}</p>
      {item.groups.map((g) => (
        <fieldset key={g.id}>
          <legend>
            {g.name}{" "}
            <small>
              Pilih {g.min}–{g.max}
            </small>
          </legend>
          {g.options.map((o) => (
            <label className="option" key={o.id}>
              <input
                type="checkbox"
                disabled={!o.available}
                checked={options.includes(o.id)}
                onChange={(e) =>
                  setOptions(
                    e.target.checked
                      ? [...options, o.id]
                      : options.filter((id) => id !== o.id),
                  )
                }
              />
              <span>
                {o.name}
                {!o.available ? " (habis)" : ""}
              </span>
              <span>+{money(o.price)}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <Field label="Catatan untuk dapur">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={orderLimits.noteLength}
          placeholder="Contoh: tidak terlalu manis"
        />
      </Field>
      <Field label="Jumlah">
        <input
          aria-label="Jumlah"
          type="number"
          value={quantity}
          min={orderLimits.minQuantity}
          max={orderLimits.maxQuantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </Field>
      <button
        className="button wide"
        disabled={
          !valid ||
          !orderSchema.shape.items.element.shape.quantity.safeParse(quantity)
            .success
        }
        onClick={() => onAdd({ modifierOptionIds: options, quantity, note })}
      >
        Tambahkan ke nampan
      </button>
    </Dialog>
  );
}
