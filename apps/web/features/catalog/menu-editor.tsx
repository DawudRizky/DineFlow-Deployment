"use client";
import {
  menuLimits,
  imageSizeLabel,
  menuDraftFromItem,
  menuSchema,
  type Category,
  type MenuDraft,
  type MenuItem,
} from "@dineflow/contracts";
import { X } from "lucide-react";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { ImageUploadField } from "../../components/image-upload-field";
import { ErrorMessage, Field } from "../../components/ui";
import { api } from "../../lib/api";
import { useAction } from "../../lib/hooks";
import { newMenuDraft } from "./editor-model";
import { ModifierGroupsEditor } from "./modifier-groups-editor";
export function MenuEditor({
  item,
  categories,
  onSaved,
  onClose,
}: {
  item: MenuItem | null;
  categories: Category[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<MenuDraft>(() =>
    item ? menuDraftFromItem(item) : newMenuDraft(categories[0]?.id),
  );
  const editId = item?.id;
  const a = useAction();
  const uploadAction = useAction();
  return (
    <Dialog label={"Form menu"} large onClose={onClose}>
      <button
        className="modal-close icon-button"
        onClick={onClose}
        aria-label="Tutup"
      >
        <X />
      </button>
      <h2>{editId ? "Edit menu" : "Menu baru"}</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const labels = String(
            new FormData(event.currentTarget).get("labels") ?? "",
          )
            .split(",")
            .map((label) => label.trim())
            .filter(Boolean);
          void a.run(async () => {
            await api(`/admin/menu${editId ? `/${editId}` : ""}`, {
              method: editId ? "PATCH" : "POST",
              body: menuSchema.parse({ ...draft, labels }),
            });
            await onSaved();
            onClose();
          });
        }}
      >
        <div className="form-grid">
          <Field label="Nama menu">
            <input
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Field label="Kategori">
            <select
              required
              value={draft.categoryId}
              onChange={(e) =>
                setDraft({ ...draft, categoryId: e.target.value })
              }
            >
              <option value="">Pilih kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Harga (Rp)">
            <input
              type="number"
              min={0}
              max={menuLimits.price}
              required
              value={draft.price}
              onChange={(e) =>
                setDraft({ ...draft, price: Number(e.target.value) })
              }
            />
          </Field>
          <ImageUploadField
            label={`Foto produk (maks ${imageSizeLabel})`}
            disabled={a.busy || uploadAction.busy}
            run={uploadAction.run}
            onUploaded={(key) =>
              setDraft((current) => ({ ...current, imageKey: key }))
            }
          />
        </div>
        <div className="form-grid">
          <Field label="Urutan tampilan (angka kecil lebih dulu)">
            <input
              type="number"
              min={0}
              max={menuLimits.sortOrder}
              value={draft.sortOrder}
              onChange={(e) =>
                setDraft({ ...draft, sortOrder: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Label diet / alergen (pisahkan koma)">
            <input
              name="labels"
              defaultValue={draft.labels.join(", ")}
              placeholder="Contoh: Mengandung susu, Vegetarian"
            />
          </Field>
        </div>
        <Field label="Deskripsi">
          <textarea
            value={draft.description}
            maxLength={menuLimits.description}
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
          />
        </Field>
        <label className="option">
          <input
            type="checkbox"
            checked={draft.available}
            onChange={(e) =>
              setDraft({ ...draft, available: e.target.checked })
            }
          />{" "}
          Tersedia untuk dipesan
        </label>
        <ModifierGroupsEditor
          groups={draft.groups}
          onChange={(groups) => setDraft((current) => ({ ...current, groups }))}
        />
        <ErrorMessage message={a.error || uploadAction.error} />
        <button className="button wide" disabled={a.busy || uploadAction.busy}>
          Simpan menu
        </button>
      </form>
    </Dialog>
  );
}
