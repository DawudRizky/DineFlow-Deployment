import { platformName } from "@dineflow/contracts";
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
export const metadata: Metadata = {
  title: `${platformName} - Monitoring cashflow bisnis`,
  description: "Pantau arus kas dan operasional bisnis dalam satu workspace.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        {children}
        <footer className="site-credit">
          <Link href="/feedback" prefetch={false}>Kirim feedback</Link>
          {" · "}
          Made by{" "}
          <a href="https://zeroframe.dev/" target="_blank" rel="noopener noreferrer">
            Zeroframe
          </a>
        </footer>
      </body>
    </html>
  );
}
