import { money } from "@dineflow/contracts";
import { Empty } from "../../components/ui";
export function CashflowChart({
  trend,
}: {
  trend: { date: string; inflow: number; outflow: number }[];
}) {
  const max = Math.max(...trend.map((d) => Math.max(d.inflow, d.outflow)), 1);
  if (!trend.length) return <Empty>Belum ada arus kas pada periode ini.</Empty>;
  return (
    <div
      className="cashflow-chart"
      role="img"
      aria-label="Arus kas harian: hijau pemasukan, merah pengeluaran"
    >
      {trend.map((t) => (
        <div className="cashflow-day" key={t.date}>
          <span>{t.date.slice(5)}</span>
          <div className="cashflow-bars">
            <div
              className="cashflow-in"
              style={{ width: `${Math.max(1, (t.inflow / max) * 100)}%` }}
              title={`Masuk ${money(t.inflow)}`}
            />
            <div
              className="cashflow-out"
              style={{ width: `${Math.max(1, (t.outflow / max) * 100)}%` }}
              title={`Keluar ${money(t.outflow)}`}
            />
          </div>
          <small>
            +{money(t.inflow)} / -{money(t.outflow)}
          </small>
        </div>
      ))}
    </div>
  );
}
