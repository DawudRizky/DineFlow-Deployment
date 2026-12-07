import Link from "next/link";
import { platformName } from "@dineflow/contracts";
export function AccountPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="account-page">
      <Link href="/" className="brand">
        {platformName}
      </Link>
      <section className="panel">
        <h1>{title}</h1>
        {children}
      </section>
      <Link href="/staff/login">Kembali ke halaman masuk</Link>
    </main>
  );
}
