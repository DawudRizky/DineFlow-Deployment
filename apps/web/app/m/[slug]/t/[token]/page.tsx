"use client";
import { use } from "react";
import { CustomerMenu } from "../../../../../features/ordering/customer-menu";
export default function Menu({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { slug, token } = use(params);
  return <CustomerMenu key={slug + token} slug={slug} tableToken={token} />;
}
