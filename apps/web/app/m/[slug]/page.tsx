import { CustomerMenu } from "../../../features/ordering/customer-menu";
export default async function StoreMenu({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string | string[] }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const table = typeof query.table === "string" ? query.table : "";
  return (
    <CustomerMenu
      key={slug + ":" + table}
      slug={slug}
      initialTableLabel={table}
    />
  );
}
