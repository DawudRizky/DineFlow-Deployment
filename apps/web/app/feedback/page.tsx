"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { platformName, type FeedbackReceipt, type FeedbackDelivery, type FeedbackStatus } from "@dineflow/contracts";
import { api } from "../../lib/api";
import { FeedbackCaptcha } from "../../components/feedback-captcha";
import { useAction, useResource } from "../../lib/hooks";
import { ErrorMessage, Field } from "../../components/ui";
const statusText: Record<FeedbackStatus, string> = {
    WAITING_SMTP: "Feedback tersimpan. Email menunggu SMTP diaktifkan.",
    QUEUED: "Feedback tersimpan dan masuk antrean email.",
    RETRYING: "Pengiriman belum berhasil; sistem akan mencoba kembali.",
    SMTP_ACCEPTED: "Server email telah menerima feedback. Penerimaan inbox belum dikonfirmasi.",
    FAILED: "Feedback tersimpan, tetapi email gagal dikirim setelah tiga percobaan.",
};
export default function FeedbackPage() {
    const action = useAction();
    const captcha=useResource<{configured:boolean;siteKey:string|null}>("/public/feedback/captcha");
    const [captchaToken,setCaptchaToken]=useState("");
    const [captchaReset,setCaptchaReset]=useState(0);
    const [receipt, setReceipt] = useState<FeedbackReceipt | null>(null);
    const request = useRef<{
        body: string;
        key: string;
    } | null>(null);
    async function refresh() { if (!receipt)
        return; await action.run(async () => { const result = await api<FeedbackDelivery>("/public/feedback/status", { method: "POST", body: { id: receipt.id, receipt: receipt.receipt } }); setReceipt({ ...receipt, status: result.status }); }); }
    return <main className="feedback-page"><Link href="/" className="brand">{platformName}</Link><section className="panel"><h1>Kirim feedback</h1><p>Saran fitur, laporan kendala, atau masukan lain dapat dikirim di sini, termasuk oleh pelanggan QR tanpa login.</p><p>Jangan sertakan kata sandi, kode OTP, atau data pembayaran pribadi.</p><ErrorMessage message={action.error || captcha.error}/>
    {receipt ? <div><div className="success" role="status">{statusText[receipt.status]}</div><p>Nomor feedback: <strong>{receipt.id}</strong></p><p>Status ini dapat diperiksa selama halaman konfirmasi masih terbuka.</p><div className="actions"><button className="button secondary" disabled={action.busy} onClick={() => void refresh()}>Perbarui status</button><button className="button" disabled={action.busy} onClick={() => { setReceipt(null); request.current = null; }}>Tulis feedback lain</button><Link className="text-button" href="/">Kembali ke beranda</Link></div></div> : <form onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); const body = { name: String(data.get("name") ?? "").trim(), email: String(data.get("email") ?? "").trim(), category: String(data.get("category") ?? "OTHER"), subject: String(data.get("subject") ?? "").trim(), message: String(data.get("message") ?? "").trim(), website: String(data.get("website") ?? "") }; const serialized = JSON.stringify(body); if (request.current?.body !== serialized)
            request.current = { body: serialized, key: crypto.randomUUID() }; const key = request.current.key; void action.run(async () => { try {const result = await api<FeedbackReceipt>("/public/feedback", { method: "POST", body:{...body,captchaToken}, key }); setReceipt(result);}finally{setCaptchaToken("");setCaptchaReset(n=>n+1);} }); }}>
      <div className="form-grid"><Field label="Nama"><input name="name" required maxLength={80} autoComplete="name"/></Field><Field label="Email untuk balasan"><input name="email" type="email" required maxLength={200} autoComplete="email"/></Field><Field label="Kategori feedback"><select name="category" defaultValue="OTHER"><option value="BUG">Laporan kendala</option><option value="FEATURE">Saran fitur</option><option value="OTHER">Masukan lain</option></select></Field><Field label="Judul feedback"><input name="subject" required minLength={3} maxLength={120}/></Field></div><input type="hidden" name="website" defaultValue=""/><Field label="Pesan feedback"><textarea name="message" required minLength={10} maxLength={3000} rows={7} placeholder="Ceritakan kendala atau saran Anda. Untuk laporan kendala, sertakan langkah yang dilakukan."/></Field><p>Nama, email, dan isi pesan akan disimpan serta dikirim ke tim pengembang. Tidak ada lampiran atau data transaksi yang diambil otomatis.</p>{captcha.data?.configured && captcha.data.siteKey ? <FeedbackCaptcha key={captchaReset} siteKey={captcha.data.siteKey} onToken={setCaptchaToken}/> : <p role="alert">{captcha.loading ? "Memuat pengaturan anti-bot..." : "Verifikasi anti-bot belum dikonfigurasi. Hubungi pengelola aplikasi."}</p>}<button className="button" disabled={action.busy || !captchaToken || !captcha.data?.configured}>{action.busy ? "Menyimpan feedback..." : "Kirim feedback"}</button>
    </form>}
  </section></main>;
}
