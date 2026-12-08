import { Leaf, Plus } from "lucide-react";
import { money, type MenuItem } from "@dineflow/contracts";
import { menuImageUrl } from "../../lib/assets";
export function ProductCard({
  item,
  onAdd,
  busy = false,
}: {
  item: MenuItem;
  onAdd?: () => void;
  busy?: boolean;
}) {
  return (
    <article className={`product ${!item.available ? "sold-out" : ""}`}>
      <div className="product-image">
        <img
          alt={item.name}
          src={menuImageUrl(item.imageKey)}
          loading="lazy"
          decoding="async"
        />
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
        {!!item.labels.length && (
          <div className="labels">
            {item.labels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        )}
        <div>
          <strong>{money(item.price)}</strong>
          {onAdd && (
            <button
              className="add-button"
              aria-label={`Tambah ${item.name}`}
              disabled={!item.available || busy}
              onClick={onAdd}
            >
              <Plus size={19} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
