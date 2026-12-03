"use client";
import { categorySchema, type Category, type z } from "@dineflow/contracts";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { ErrorMessage, Field } from "../../components/ui";
import { api } from "../../lib/api";
import { useAction } from "../../lib/hooks";
type Draft = z.infer<typeof categorySchema>;
const emptyDraft = (): Draft => ({
  name: "",
  sortOrder: categorySchema.shape.sortOrder.parse(undefined),
  active: categorySchema.shape.active.parse(undefined),
});
export function CategoryManager({
  categories,
  onChanged,
}: {
  categories: Category[];
  onChanged: () => Promise<void>;
}) {
  const action = useAction(onChanged);
  const [editing, setEditing] = useState<string>();
  const [draft, setDraft] = useState(emptyDraft);
  function reset() {
    setEditing(undefined);
    setDraft(emptyDraft());
  }
  return (
    <section className="panel">
      <h2>Kategori</h2>
      <div className="category-tabs">
        {categories.map((category) => (
          <button
            key={category.id}
            onClick={() => {
              setEditing(category.id);
              setDraft(categorySchema.strip().parse(category));
            }}
          >
            {category.name}
            {!category.active ? " (nonaktif)" : ""}
            <Pencil size={13} />
          </button>
        ))}
      </div>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          void action.run(async () => {
            await api(`/admin/categories${editing ? `/${editing}` : ""}`, {
              method: editing ? "PATCH" : "POST",
              body: categorySchema.parse(draft),
            });
            reset();
          });
        }}
      >
        <input
          aria-label="Nama kategori"
          placeholder="Nama kategori"
          required
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
        <Field label="Urutan kategori">
          <input
            type="number"
            min={0}
            value={draft.sortOrder}
            onChange={(event) =>
              setDraft({ ...draft, sortOrder: Number(event.target.value) })
            }
          />
        </Field>
        <label className="option">
          <input
            type="checkbox"
            checked={draft.active}
            onChange={(event) =>
              setDraft({ ...draft, active: event.target.checked })
            }
          />
          Aktif
        </label>
        <button className="button secondary" disabled={action.busy}>
          {editing ? "Simpan kategori" : "Tambah kategori"}
        </button>
        {editing && (
          <button type="button" className="text-button" onClick={reset}>
            Batal edit
          </button>
        )}
      </form>
      <ErrorMessage message={action.error} />
    </section>
  );
}
