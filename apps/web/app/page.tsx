import { Coffee, QrCode, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
export default function Home() {
  return (
    <main className="welcome">
      <div className="brand">
        <UtensilsCrossed /> DineFlow<span className="brand-dot">●</span>
      </div>
      <div className="welcome-content">
        <span className="eyebrow">SCAN. ORDER. SERVE.</span>
        <h1>
          Rasa yang baik.
          <br />
          <em>Alur yang nyaman.</em>
        </h1>
        <p>
          Pesan dari meja, nikmati momennya.
          <br />
          Untuk mulai memesan, pindai QR di meja kamu.
        </p>
        <div className="welcome-links">
          <Link className="button" href="/staff/login">
            <Coffee size={18} /> Masuk sebagai staf
          </Link>
          <span>
            <QrCode size={18} /> QR tersedia di setiap meja
          </span>
        </div>
      </div>
      <div className="welcome-art">
        <span className="art-circle" />
        <span className="pastry-large">🥐</span>
        <p>
          Dibuat dengan hati.
          <br />
          Disajikan dengan hangat.
        </p>
      </div>
      <footer>
        DineFlow <span>Satu meja, banyak cerita.</span>
      </footer>
    </main>
  );
}
