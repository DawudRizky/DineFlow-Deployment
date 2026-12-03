import { money, type Amounts } from "@dineflow/contracts";
const amountFields = [
  { key: "subtotal", label: "Subtotal" },
  { key: "service", label: "Layanan" },
  { key: "tax", label: "Pajak" },
] as const;

// Render authoritative bill snapshots or a caller's explicit cart estimate.
// This component never recalculates financial values.
export function AmountSummary({
  amounts,
  estimated = false,
  hideZeroFees = false,
  thermal = false,
}: {
  amounts: Amounts;
  estimated?: boolean;
  hideZeroFees?: boolean;
  thermal?: boolean;
}) {
  const rows = amountFields.filter(
    (row) => row.key === "subtotal" || !hideZeroFees || amounts[row.key] !== 0,
  );
  const totalLabel = estimated ? "Estimasi total" : thermal ? "TOTAL" : "Total";
  if (thermal)
    return (
      <>
        {[
          ...rows.map((row) => ({ label: row.label, value: amounts[row.key] })),
          { label: totalLabel, value: amounts.total },
        ].map((row) => (
          <div className="thermal-total" key={row.label}>
            <span>{row.label}</span>
            <strong>{money(row.value)}</strong>
          </div>
        ))}
      </>
    );
  return (
    <div className="cart-totals">
      {rows.map((row) => (
        <div key={row.key}>
          <span>{row.label}</span>
          <span>{money(amounts[row.key])}</span>
        </div>
      ))}
      <div className="total">
        <strong>{totalLabel}</strong>
        <strong>{money(amounts.total)}</strong>
      </div>
    </div>
  );
}
