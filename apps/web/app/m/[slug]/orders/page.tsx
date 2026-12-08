import { OrderStatusView } from "../../../../features/ordering/order-status";
export default async function Orders({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <main className="status-page">
      <h1>Pesananmu</h1>
      <OrderStatusView menuHref={`/m/${encodeURIComponent(slug)}`} />
    </main>
  );
}
