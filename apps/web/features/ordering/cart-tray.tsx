"use client";
import { money, orderLimits } from "@dineflow/contracts";
import { Check, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { AmountSummary } from "../../components/amount-summary";
import { ErrorMessage } from "../../components/ui";
import { menuImageUrl } from "../../lib/assets";
import type { useOrderCart } from "./use-order-cart";
export function CartTray({
  controller,
  open,
  onClose,
}: {
  controller: ReturnType<typeof useOrderCart>;
  open: boolean;
  onClose: () => void;
}) {
  const {
    cart,
    count,
    amounts,
    busy,
    error,
    priceReviewed,
    review,
    setReview,
    submit,
    reprice,
    changeQuantity,
    canSubmit,
  } = controller;
  return (
    <aside className={`tray-panel ${open ? "mobile-open" : ""}`}>
      <div className="tray-heading">
        <div>
          <span className="eyebrow">PILIHANMU</span>
          <h2>
            Nampan hangatmu<span>({count})</span>
          </h2>
        </div>
        <ShoppingBag />
        <button
          className="mobile-only icon-button"
          aria-label="Tutup nampan"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      <div className="wood-tray" aria-hidden="true">
        {cart.length ? (
          cart.map((l, i) => (
            <div className="tray-food" key={i}>
              <img src={menuImageUrl(l.imageKey)} alt="" />
              <span>×{l.quantity}</span>
            </div>
          ))
        ) : (
          <div className="tray-empty">
            <ShoppingBag size={30} />
            <span>
              Tempat untuk
              <br />
              favoritmu.
            </span>
          </div>
        )}
      </div>
      {!cart.length ? (
        <p className="tray-caption">
          Nampanmu masih kosong.
          <br />
          Pilih yang kamu suka.
        </p>
      ) : (
        <div className="cart-list">
          {cart.map((l, i) => (
            <div className="cart-row" key={i}>
              <div>
                <strong>{l.name}</strong>
                <small>
                  {l.optionNames.join(", ")}
                  {l.note && ` · ${l.note}`}
                </small>
                <span>{money(l.expectedUnitPriceMinor * l.quantity)}</span>
              </div>
              <div className="quantity">
                <button
                  aria-label={`Kurangi ${l.name}`}
                  disabled={busy}
                  onClick={() => changeQuantity(i, -1)}
                >
                  <Minus size={14} />
                </button>
                <span>{l.quantity}</span>
                <button
                  aria-label={`Tambah jumlah ${l.name}`}
                  disabled={l.quantity >= orderLimits.maxQuantity || busy}
                  onClick={() => changeQuantity(i, 1)}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="muted" aria-label="Tujuan pesanan">
        {controller.fulfillmentLabel}
      </p>
      <AmountSummary amounts={amounts} estimated hideZeroFees />
      <ErrorMessage message={error} />
      {error && (
        <button className="text-button" onClick={() => void reprice()}>
          Tinjau & perbarui harga keranjang
        </button>
      )}
      {priceReviewed && (
        <p className="success" role="status">
          Harga terbaru ditampilkan. Periksa total lalu konfirmasi kembali.
        </p>
      )}
      {review ? (
        <div className="confirm-box">
          <p>
            Kirim {count} item untuk {controller.fulfillmentLabel}? Pembayaran
            dilakukan di kasir.
          </p>
          <button
            className="button wide"
            disabled={!canSubmit}
            onClick={() => void submit()}
          >
            {busy ? "Mengirim…" : "Ya, kirim pesanan"}
          </button>
          <button
            className="text-button"
            disabled={busy}
            onClick={() => setReview(false)}
          >
            Tinjau lagi
          </button>
        </div>
      ) : (
        <button
          className="button wide"
          disabled={!canSubmit}
          onClick={() => setReview(true)}
        >
          Kirim pesanan ke kasir
        </button>
      )}
      <p className="cart-footnote">
        <Check size={14} /> Pembayaran di kasir · Tanpa bayar online
      </p>
    </aside>
  );
}
