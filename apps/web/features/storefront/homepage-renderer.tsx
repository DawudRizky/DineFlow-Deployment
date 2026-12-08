import {
  defaultHomepage,
  homepageSectionLabels,
  platformName,
  type Catalog,
  type HomepageConfig,
} from "@dineflow/contracts";
import type { ReactNode } from "react";
import Link from "next/link";
import { ReceiptText, Store } from "lucide-react";
import { ProductCard } from "../ordering/product-card";

export function HomepageRenderer({
  config = defaultHomepage(),
  catalog,
  catalogSlot,
  headerExtra,
}: {
  config?: HomepageConfig;
  catalog: Catalog;
  catalogSlot?: ReactNode;
  headerExtra?: ReactNode;
}) {
  const outlet = catalog.outlet;
  return (
    <div className={`homepage-template homepage-${config.template}`}>
      {config.sections
        .filter((s) => s.enabled)
        .map((section) => {
          const title =
            section.title ||
            (section.type === "hero"
              ? outlet.name
              : homepageSectionLabels[section.type]);
          const text =
            section.text ||
            (section.type === "about" ? outlet.description : "");
          switch (section.type) {
            case "header":
              return (
                <header className="guest-header" key={section.type}>
                  <Link
                    href={`/m/${encodeURIComponent(outlet.slug)}`}
                    className="brand"
                  >
                    {outlet.logoKey ? (
                      <img
                        className="outlet-logo"
                        src={`/uploads/${outlet.logoKey}`}
                        alt=""
                      />
                    ) : (
                      <Store size={24} />
                    )}
                    {section.title || outlet.name}
                  </Link>
                  <div>
                    {section.text && <span>{section.text}</span>}
                    {catalog.orderingEnabled !== false && (
                      <Link
                        href={`/m/${encodeURIComponent(outlet.slug)}/orders`}
                      >
                        <ReceiptText size={17} /> Pesananku
                      </Link>
                    )}
                    {headerExtra}
                  </div>
                </header>
              );
            case "hero":
              return (
                <section className="menu-hero" key={section.type}>
                  <div>
                    <span className="eyebrow">
                      {outlet.tagline || "SELAMAT DATANG"}
                    </span>
                    <h1>{title}</h1>
                    <p>
                      {section.text ||
                        outlet.description ||
                        "Temukan pilihan produk dan layanan kami."}
                    </p>
                  </div>
                  <div className="hero-illustration">
                    {section.imageKey || outlet.coverKey ? (
                      <img
                        src={`/uploads/${section.imageKey || outlet.coverKey}`}
                        alt={title}
                      />
                    ) : (
                      <Store size={96} aria-hidden="true" />
                    )}
                  </div>
                </section>
              );
            case "catalog":
              return (
                <section key={section.type} id="catalog">
                  {section.title && <h2>{section.title}</h2>}
                  {section.text && <p>{section.text}</p>}
                  {catalogSlot ?? (
                    <div className="product-grid">
                      {catalog.items.map((item) => (
                        <ProductCard key={item.id} item={item} />
                      ))}
                    </div>
                  )}
                </section>
              );
            case "categories":
              return (
                <section className="panel" key={section.type}>
                  <h2>{title}</h2>
                  {text && <p>{text}</p>}
                  <div className="category-tabs">
                    {catalog.categories
                      .filter((c) => c.active)
                      .map((c) => (
                        <a
                          className="button secondary"
                          key={c.id}
                          href="#catalog"
                        >
                          {c.name}
                        </a>
                      ))}
                  </div>
                </section>
              );
            case "featured": {
              const items = catalog.items.filter((item) =>
                section.productIds.includes(item.id),
              );
              return (
                <section key={section.type}>
                  <h2>{title}</h2>
                  {text && <p>{text}</p>}
                  <div className="product-grid">
                    {items.map((item) => (
                      <ProductCard key={item.id} item={item} />
                    ))}
                  </div>
                  {!items.length && (
                    <p className="muted">
                      Belum ada produk unggulan untuk outlet ini.
                    </p>
                  )}
                </section>
              );
            }
            case "footer":
              return (
                <footer className="guest-footer" key={section.type}>
                  <span className="brand">{section.title || platformName}</span>
                  <span>{section.text || outlet.tagline || outlet.name}</span>
                </footer>
              );
            default:
              return (
                <section className="panel" key={section.type}>
                  <h2>{title}</h2>
                  {text && <p className="homepage-text">{text}</p>}
                  {section.imageKey && (
                    <img
                      className="homepage-about-image"
                      src={`/uploads/${section.imageKey}`}
                      alt={title}
                      loading="lazy"
                    />
                  )}
                </section>
              );
          }
        })}
    </div>
  );
}
