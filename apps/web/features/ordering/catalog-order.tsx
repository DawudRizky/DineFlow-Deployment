"use client";
import { menuImageUrl } from "../../lib/assets";
import { money, type MenuItem } from "@dineflow/contracts";
import { Leaf, Plus, Search, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { CartTray } from "./cart-tray";
import { useOrderCart, type OrderCartOptions } from "./use-order-cart";
import { VariantDialog } from "./variant-dialog";
export function CatalogOrder(props: OrderCartOptions) {
  const { catalog, staff = false } = props;
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [showTray, setShowTray] = useState(false);
  const controller = useOrderCart({
    ...props,
    onOrdered: (order) => {
      setShowTray(false);
      props.onOrdered(order);
    },
  });
  const open = (item: MenuItem) => setSelected(item);
  return (
    <div className={`ordering-layout ${staff ? "compact-ordering" : ""}`}>
      <section className="menu-content">
        <div className="menu-tools">
          <div className="category-tabs">
            <button
              className={category === "all" ? "selected" : ""}
              onClick={() => setCategory("all")}
            >
              Semua menu
            </button>
            {catalog.categories
              .filter((c) => c.active)
              .map((c) => (
                <button
                  className={category === c.id ? "selected" : ""}
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                >
                  {c.name}
                </button>
              ))}
          </div>
          <label className="search">
            <Search size={18} />
            <input
              aria-label="Cari menu"
              placeholder="Cari favoritmu…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
        <div className="section-heading">
          <h2>
            {category === "all"
              ? "Pilihan untuk harimu"
              : catalog.categories.find((c) => c.id === category)?.name}
          </h2>
          <span>
            {catalog.items.filter((i) => i.available).length} menu tersedia
          </span>
        </div>
        <div className="product-grid">
          {catalog.items
            .filter(
              (i) =>
                (category === "all" || i.categoryId === category) &&
                i.name.toLowerCase().includes(search.toLowerCase()),
            )
            .map((item) => (
              <article
                className={`product ${!item.available ? "sold-out" : ""}`}
                key={item.id}
              >
                <div className="product-image">
                  <img alt={item.name} src={menuImageUrl(item.imageKey)} />
                  {!item.available ? (
                    <span className="product-tag">Habis hari ini</span>
                  ) : item.groups.length > 0 ? (
                    <span className="product-tag">
                      <Leaf size={12} /> Bisa disesuaikan
                    </span>
                  ) : null}
                </div>
                <div className="product-info">
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                  {item.labels.length > 0 && (
                    <div className="product-labels">
                      {item.labels.map((label) => (
                        <span key={label}>{label}</span>
                      ))}
                    </div>
                  )}
                  <div>
                    <strong>{money(item.price)}</strong>
                    <button
                      className="add-button"
                      aria-label={`Tambah ${item.name}`}
                      disabled={!item.available || controller.busy}
                      onClick={() => open(item)}
                    >
                      <Plus size={19} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
        </div>
        {catalog.items.length === 0 && (
          <p className="empty">Menu belum tersedia.</p>
        )}
      </section>
      <CartTray
        controller={controller}
        open={showTray}
        onClose={() => setShowTray(false)}
      />
      <button className="mobile-cart" onClick={() => setShowTray(true)}>
        <ShoppingBag size={20} />
        {controller.count} item{" "}
        <strong>{money(controller.amounts.total)}</strong>
        <span>Lihat nampan</span>
      </button>
      {selected && (
        <VariantDialog
          item={selected}
          onClose={() => setSelected(null)}
          onAdd={(selection) => {
            controller.addSelection(selected, selection);
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}
