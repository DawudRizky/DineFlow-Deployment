import {
  money,
  type KitchenOrderLine,
  type OrderLine,
} from "@dineflow/contracts";
export type KitchenLine = KitchenOrderLine;
type Props =
  | { lines: OrderLine[]; showPrices?: true }
  | { lines: KitchenLine[]; showPrices: false };
export function LineItems(props: Props) {
  const prices =
    props.showPrices === false
      ? null
      : props.lines.map((line) => money(line.unitPrice * line.quantity));
  return (
    <>
      {props.lines.map((line, index) => (
        <div className="line-item" key={line.id}>
          <div>
            <strong>
              {line.quantity}× {line.name}
            </strong>
            <small>
              {[
                line.modifiers.map((modifier) => modifier.name).join(", "),
                line.note,
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </div>
          {prices && <span>{prices[index]}</span>}
        </div>
      ))}
    </>
  );
}
