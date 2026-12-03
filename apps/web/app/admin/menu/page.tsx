"use client";
import { money, type Catalog, type MenuItem } from "@dineflow/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { ErrorMessage, Loading } from "../../../components/ui";
import { CategoryManager } from "../../../features/catalog/category-manager";
import { MenuEditor } from "../../../features/catalog/menu-editor";
import { api } from "../../../lib/api";
import { useAction, useResource } from "../../../lib/hooks";
export default function MenuAdmin() {
  const r = useResource<Catalog>("/pos/catalog");
  const a = useAction(r.reload);
  const [editing, setEditing] = useState<MenuItem | null | undefined>(
    undefined,
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">KATALOG</span>
          <h1>Menu yang mengundang selera.</h1>
          <p>Atur pilihan, harga, dan ketersediaan dari satu tempat.</p>
        </div>
        <button className="button" onClick={() => setEditing(null)}>
          <Plus size={18} />
          Tambah menu
        </button>
      </div>
      <ErrorMessage message={r.error || a.error} />
      {r.loading ? (
        <Loading />
      ) : (
        <>
          <CategoryManager
            categories={r.data?.categories ?? []}
            onChanged={r.reload}
          />{" "}
          <div className="panel table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Kategori</th>
                  <th>Harga</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {r.data?.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                    </td>
                    <td>
                      {
                        r.data?.categories.find((c) => c.id === item.categoryId)
                          ?.name
                      }
                    </td>
                    <td>{money(item.price)}</td>
                    <td>
                      <span
                        className={`badge ${item.available ? "available" : "rejected"}`}
                      >
                        {item.available ? "Tersedia" : "Habis"}
                      </span>
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          className="text-button"
                          onClick={() => setEditing(item)}
                        >
                          Edit
                        </button>
                        <button
                          className="text-button danger-text"
                          onClick={() =>
                            void a.run(() =>
                              api(`/admin/menu/${item.id}`, {
                                method: "DELETE",
                              }),
                            )
                          }
                        >
                          Arsipkan
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {editing !== undefined && (
        <MenuEditor
          key={editing?.id ?? "new"}
          item={editing}
          categories={r.data?.categories ?? []}
          onSaved={r.reload}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
