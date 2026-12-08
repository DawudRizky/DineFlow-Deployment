import { OrderStatusView } from "../../../../../features/ordering/order-status";
export default async function Status({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { slug, token } = await params;
  return (
    <main className="status-page">
      <h1>Dari dapur ke mejamu.</h1>
      <OrderStatusView token={token} menuHref={`/m/${encodeURIComponent(slug)}`} />
    </main>
  );
}
