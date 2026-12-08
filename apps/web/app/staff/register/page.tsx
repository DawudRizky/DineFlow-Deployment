import Link from "next/link";
export default function Register() {
  return <main className="login-form"><h1>Pendaftaran dikelola superadmin</h1><p>Akun pengguna hanya dapat dibuat oleh administrator platform. Hubungi pengelola platform atau ajukan akun melalui owner bisnis Anda.</p><Link className="button" href="/staff/login">Masuk dengan akun yang tersedia</Link></main>;
}
