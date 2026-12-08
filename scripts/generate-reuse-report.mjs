/* Static, read-only source audit. Run from the project root with Node.js. */
/* global console */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, URL } from "node:url";
import ts from "typescript";
import defaults from "../packages/contracts/src/defaults.json" with { type: "json" };
const { apiPrefix: API_PREFIX, businessTimezone: BUSINESS_TIMEZONE } = defaults;

const root = fileURLToPath(new URL("..", import.meta.url));
const output = "docs/PENJELASAN_FILE_DAN_REUSE.md";
const slash = value => value.replaceAll("\\", "/");
const relative = value => slash(path.relative(root, value));
const excludedDirectories = new Set(["node_modules", ".next", "dist", ".git", "test-results", "playwright-report"]);
function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    const name = relative(file);
    if (entry.isDirectory()) {
      // Do not exclude src/uploads: it is application code, not stored images.
      if (excludedDirectories.has(entry.name) || name === "uploads" || name === "apps/api/uploads") return [];
      return walk(file);
    }
    if (name === output || name.endsWith(".tsbuildinfo")) return [];
    if (entry.name.startsWith(".env") && !entry.name.endsWith(".example")) return [];
    return [name];
  });
}
const inventory = walk(root).sort();
const typedFiles = inventory.filter(file => /\.tsx?$/.test(file) && !file.endsWith(".d.ts"));
const program = ts.createProgram(typedFiles.map(file => path.join(root, file)), {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX,
  experimentalDecorators: true, emitDecoratorMetadata: true,
  esModuleInterop: true, skipLibCheck: true, resolveJsonModule: true, noEmit: true,
});
const checker = program.getTypeChecker();
const sources = typedFiles.map(file => program.getSourceFile(path.join(root, file))).filter(Boolean);
const sourceSet = new Set(sources.map(source => relative(source.fileName)));
const definitions = [];
const declarations = new Map();
const symbols = new Map();
const moduleEdges = [];
const assetEdges = [];
const sourceByName = new Map(sources.map(source => [relative(source.fileName), source]));
const isTest = file => file.startsWith("tests/");
const lineOf = (node, source = node.getSourceFile()) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
const text = node => node?.getText().replace(/\s+/g, " ") ?? "";

function register(node, name, kind, scope, publicMember = false) {
  const source = node.getSourceFile();
  const record = { node, file: relative(source.fileName), line: lineOf(node), name: [...scope, name].join("."), kind, exported: new Set(), publicMember, refs: [] };
  definitions.push(record);
  declarations.set(node, record);
  if (node.name) {
    const symbol = checker.getSymbolAtLocation(node.name);
    if (symbol) symbols.set(symbol, record);
  }
  return record;
}
function collect(node, scope = []) {
  let childScope = scope;
  if (ts.isFunctionDeclaration(node) && node.name) {
    register(node, text(node.name), "fungsi", scope);
    childScope = [...scope, text(node.name)];
  } else if (ts.isClassDeclaration(node) && node.name) {
    register(node, text(node.name), "kelas", scope);
    childScope = [...scope, text(node.name)];
  } else if (ts.isMethodDeclaration(node) && node.name) {
    const privateMember = ts.getModifiers(node)?.some(modifier => modifier.kind === ts.SyntaxKind.PrivateKeyword || modifier.kind === ts.SyntaxKind.ProtectedKeyword);
    register(node, text(node.name), "metode", scope, !privateMember);
    childScope = [...scope, text(node.name)];
  } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
    const callable = node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer));
    const topLevel = ts.isVariableDeclarationList(node.parent) && ts.isVariableStatement(node.parent.parent) && ts.isSourceFile(node.parent.parent.parent);
    if (callable || topLevel) {
      register(node, text(node.name), callable ? "fungsi/arrow" : /Schema$/.test(text(node.name)) ? "skema" : "konstanta", scope);
      if (callable) childScope = [...scope, text(node.name)];
    }
  } else if ((ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name) {
    register(node, text(node.name), ts.isInterfaceDeclaration(node) ? "interface" : "tipe", scope);
  } else if (ts.isPropertyAssignment(node) && node.name && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
    // Named callback members returned by hooks are part of their reusable API.
    register(node, text(node.name), "callback bernama", scope);
  }
  ts.forEachChild(node, child => collect(child, childScope));
}
sources.forEach(source => collect(source));

function resolveRecord(symbol, seen = new Set()) {
  if (!symbol || seen.has(symbol)) return undefined;
  seen.add(symbol);
  if (symbols.has(symbol)) return symbols.get(symbol);
  if (symbol.flags & ts.SymbolFlags.Alias) {
    try { return resolveRecord(checker.getAliasedSymbol(symbol), seen); } catch { return undefined; }
  }
  for (const declaration of symbol.declarations ?? []) {
    if (declarations.has(declaration)) return declarations.get(declaration);
    if (ts.isShorthandPropertyAssignment(declaration)) {
      const result = resolveRecord(checker.getShorthandAssignmentValueSymbol(declaration), seen);
      if (result) return result;
    }
    if (ts.isExportAssignment(declaration)) {
      const result = resolveRecord(checker.getSymbolAtLocation(declaration.expression), seen);
      if (result) return result;
    }
  }
  return undefined;
}
for (const source of sources) {
  const moduleSymbol = checker.getSymbolAtLocation(source);
  if (!moduleSymbol) continue;
  for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
    const record = resolveRecord(symbol);
    if (record?.file === relative(source.fileName)) record.exported.add(symbol.name);
  }
}
function isDefinitionOrBinding(node) {
  const parent = node.parent;
  if (ts.isImportSpecifier(parent) || ts.isImportClause(parent) || ts.isNamespaceImport(parent) || ts.isExportSpecifier(parent) || ts.isImportEqualsDeclaration(parent)) return true;
  return parent.name === node && (ts.isVariableDeclaration(parent) || ts.isParameter(parent) || ts.isFunctionDeclaration(parent) || ts.isClassDeclaration(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent) || ts.isInterfaceDeclaration(parent) || ts.isTypeAliasDeclaration(parent) || ts.isPropertySignature(parent) || ts.isMethodSignature(parent) || ts.isBindingElement(parent) || ts.isPropertyAssignment(parent));
}
function referenceKind(node) {
  const parent = node.parent;
  if ((ts.isJsxOpeningElement(parent) || ts.isJsxSelfClosingElement(parent)) && parent.tagName === node) return "jsx";
  if (ts.isJsxClosingElement(parent)) return null;
  let expression = node;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) expression = parent;
  if (ts.isCallExpression(expression.parent) && expression.parent.expression === expression) return "call";
  if (ts.isNewExpression(expression.parent) && expression.parent.expression === expression) return "new";
  for (let ancestor = parent; ancestor && !ts.isStatement(ancestor); ancestor = ancestor.parent) {
    if (ts.isTypeNode(ancestor)) return "type";
    if (ts.isExpression(ancestor) && !ts.isPropertyAccessExpression(ancestor)) break;
  }
  return "value";
}
function resolveDependency(specifier, owner) {
  const resolved = ts.resolveModuleName(specifier, owner.fileName, program.getCompilerOptions(), ts.sys).resolvedModule;
  if (resolved && sourceSet.has(relative(resolved.resolvedFileName))) return relative(resolved.resolvedFileName);
  if (specifier.startsWith(".")) {
    const base = path.resolve(path.dirname(owner.fileName), specifier);
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
      if (inventory.includes(relative(candidate))) return relative(candidate);
    }
  }
  return undefined;
}
function scan(node, source) {
  const file = relative(source.fileName);
  if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
    const target = resolveDependency(node.moduleSpecifier.text, source);
    if (target) moduleEdges.push({ from: file, to: target, line: lineOf(node, source), kind: ts.isExportDeclaration(node) ? "re-export" : "import" });
  }
  if (ts.isStringLiteralLike(node) && !ts.isImportDeclaration(node.parent) && !ts.isExportDeclaration(node.parent)) {
    const value = node.text;
    const target = value.startsWith("/") ? `apps/web/public${value}` : value.startsWith(".") ? relative(path.resolve(path.dirname(source.fileName), value)) : value;
    if (inventory.includes(target) && /\.(svg|png|webp|jpg)$/.test(target)) assetEdges.push({from:file,to:target,line:lineOf(node,source)});
  }
  if (ts.isIdentifier(node) && !isDefinitionOrBinding(node)) {
    let symbol = ts.isShorthandPropertyAssignment(node.parent) ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node);
    const record = resolveRecord(symbol);
    const kind = referenceKind(node);
    if (record && kind) record.refs.push({ file, line: lineOf(node, source), position: node.getStart(source), kind });
  }
  ts.forEachChild(node, child => scan(child, source));
}
sources.forEach(source => scan(source, source));

const purposes = {
  "apps/api/prisma/demo-config.ts": "Konfigurasi outlet dan akun demo dasar/lengkap tanpa pengulangan seed.",
  "apps/api/prisma/demo-policy.ts": "Validasi password dan larangan seed production untuk kedua CLI demo.",
  "apps/api/prisma/demo-shop.ts": "Pembentukan katalog, staf dan meja bersama untuk kedua jenis demo.",
  "apps/api/prisma/demo-scenarios.ts": "Daftar skenario dummy dengan key stabil untuk replay idempotent.",
  "apps/api/prisma/demo-data.ts": "Orkestrasi skenario dummy melalui service transaksi aplikasi yang sama.",
  "apps/api/prisma/demo.ts": "CLI data dummy lengkap dan ringkasan akun/outlet.",
  "tests/integration/demo-fixture.test.ts": "Memverifikasi isi fixture, status transaksi dan rerun tanpa reset kredensial.",
  "apps/web/features/ordering/customer-access.ts": "Pembentuk endpoint katalog/join untuk satu link toko, pilihan meja dan QR lama; tidak menduplikasi aturan akses server.",
  "packages/contracts/src/fulfillment.ts": "Label lokasi meja/takeaway dan aturan serah langsung setelah pembayaran yang dipakai UI serta server.",
  "apps/web/features/ordering/customer-menu.tsx": "Satu storefront untuk pilihan takeaway/meja di link toko berpola dan QR pintasan lama; URL mempertahankan pilihan, sedangkan akses dibuat melalui POST saat mengirim.",
  "apps/web/features/pos/new-sale-button.tsx": "Membuka transaksi takeaway kasir tanpa memilih meja, dengan retry key tetap selama komponen aktif.",
  "packages/contracts/src/protocol.ts": "Prefix API dan nama header bersama; URL diturunkan dari defaults.json.",
  "packages/contracts/src/documents.ts": "DTO cetak bertipe union: KOT tanpa harga dan bill/receipt dengan Amounts serta payment snapshot.",
  "apps/api/src/auth/guest-identity.ts": "Satu resolver guest untuk join, HTTP dan socket, dengan expiry eksklusif serta dukungan transaksi.",
  "apps/api/src/auth/identity-policy.ts": "Normalisasi email dan nama cookie autentikasi bersama.",
  "apps/api/src/core/storage.ts": "Satu resolver direktori upload untuk server, uploader dan generator aset demo.",
  "apps/api/src/core/snapshot.ts": "Serialisasi snapshot JSON bersama untuk hasil idempotency dan tagihan.",
  "apps/api/src/realtime/rooms.ts": "Pembentuk nama room yang sama untuk subscriber dan publisher realtime.",
  "apps/api/prisma/demo-menu.ts": "Metadata menu demo dengan key stabil, dibagi oleh seed dan generator ilustrasi.",
  "apps/web/components/basis-points-field.tsx": "Field persentase bersama untuk service/pajak, dengan satu konversi basis point dan policy rate.",
  "apps/web/features/pos/order-commands.ts": "Mutation status bertipe dengan schema POS/kitchen sesuai konteks tanpa mengirim reason ke schema kitchen.",
  "apps/web/lib/routes.ts": "Pembentuk URL dokumen cetak bersama untuk antrean, sesi dan histori.",
  "tests/policies.test.ts": "Tes batas input, alasan, pilihan cetak dan keselarasan validator rate.",
  "tests/integration/guest-identity.test.ts": "Tes PostgreSQL nyata untuk expiry eksklusif dan lookup guest dalam transaksi.",
  "tests/support/database.ts": "Resolver database tes dengan guard wajib nama berakhiran _test sebelum koneksi.",
  "tests/support/socket.ts": "Helper koneksi socket dengan timeout/cleanup serta penantian event bounded untuk harness tes.",
  "apps/web/next.config.ts": "Konfigurasi Next.js: transpile contracts dan proxy API, Socket.IO serta gambar upload ke backend.",
  "playwright.config.ts": "Konfigurasi tes browser: direktori tes, Chrome, timeout, artefak kegagalan dan startup/reuse server lokal.",
  "packages/contracts/src/index.ts": "Pintu impor publik (barrel). Mengekspor ulang modul kontrak; pemakai @dineflow/contracts diarahkan ke deklarasi asli untuk penghitungan simbol.",
  "packages/contracts/src/formatting.ts": "Satu sumber format Rupiah, tanggal/jam Indonesia, timezone Jakarta, dan batas hari laporan.",
  "packages/contracts/src/money.ts": "Menghitung subtotal, service, pajak, total integer dan batas aman nominal; UI hanya memakai hasilnya untuk estimasi.",
  "packages/contracts/src/workflow.ts": "Mendefinisikan peran, akses area, status, transisi, label serta antrean dapur bersama.",
  "packages/contracts/src/payments.ts": "Daftar metode pembayaran dan label manusia yang sama untuk kasir, admin, laporan dan cetakan.",
  "packages/contracts/src/policies.ts": "Konfigurasi batas pesanan/alasan/varian/upload/paginasi dan TTL sesi; bukan penyimpanan kredensial.",
  "packages/contracts/src/schemas.ts": "Validasi Zod untuk input API/form dan bentuk modifier; mutasi tetap strict.",
  "packages/contracts/src/models.ts": "Tipe publik yang diturunkan dari schema, termasuk pemisahan QueueOrder dan KitchenOrder yang tidak membawa harga.",
  "packages/contracts/src/catalog.ts": "Validasi/perhitungan varian dan proyeksi katalog menjadi draft editor tanpa ID metadata server.",
  "apps/api/src/main.ts": "Entry point NestJS: validasi environment, middleware keamanan, prefix API, rate limit, aset, OpenAPI development dan listen server.",
  "apps/api/src/app.module.ts": "Merakit provider/controller dan modul DI; juga mendefinisikan endpoint liveness/readiness.",
  "apps/api/src/core/database.ts": "Prisma client bersama, shutdown koneksi, transaksi SERIALIZABLE dan retry konflik dengan backoff.",
  "apps/api/src/core/commands.ts": "Token/hash/nomor dokumen, guard bisnis, audit/outbox serta idempotency yang disimpan atomik bersama mutasi.",
  "apps/api/src/core/credentials.ts": "Membuat masa kedaluwarsa dan kode join dari kebijakan sesi bersama.",
  "apps/api/src/core/http.ts": "Parser schema dan filter error HTTP yang menghindari kebocoran detail internal.",
  "apps/api/src/core/origins.ts": "Allowlist origin yang dipakai bersama oleh mutasi HTTP dan koneksi Socket.IO.",
  "apps/api/src/auth/auth.ts": "Identitas staf, cookie, login/logout, dekorator akses dan guard role/outlet.",
  "apps/api/src/auth/auth.controller.ts": "Endpoint login, logout dan identitas; mendelegasikan perilaku ke AuthService.",
  "apps/api/src/auth/passwords.ts": "Satu implementasi Argon2id untuk hashing dan verifikasi, termasuk seed/bootstrap/staf.",
  "apps/api/src/catalog/catalog.queries.ts": "Bentuk include menu+kelompok+opsi Prisma bersama agar pembacaan katalog dan validasi order konsisten.",
  "apps/api/src/catalog/catalog.service.ts": "Membaca katalog internal/publik dan mencocokkan slug/QR dengan meja yang benar.",
  "apps/api/src/tables/tables.service.ts": "Daftar meja, buka/join/rotasi kode, pemeriksaan guest, detail sesi dan penutupan yang memenuhi syarat.",
  "apps/api/src/orders/order.queries.ts": "Bentuk pembacaan order/lines/ticket/correction yang dipakai lintas operasi.",
  "apps/api/src/orders/order.presenters.ts": "Memproyeksikan order menjadi data dapur tanpa harga; dipakai antrean dan snapshot KOT.",
  "apps/api/src/orders/orders.service.ts": "Satu jalur validasi/penyimpanan order guest maupun kasir, antrean, status privat, transisi dan tiket.",
  "apps/api/src/billing/billing.service.ts": "Menerbitkan snapshot tagihan, void/reopen, pelunasan manual atomik, dan histori terpaginasikan.",
  "apps/api/src/printing/printing.service.ts": "Mengambil dokumen berizin dari snapshot dan mencatat permintaan/hasil cetak.",
  "apps/api/src/printing/print-status.ts": "Menambahkan status percobaan cetak terakhir ke order untuk daftar/detail staf.",
  "apps/api/src/admin/admin.service.ts": "CRUD admin, settings, agregasi penjualan lunas dan audit; transaksi finansial tetap di service khusus.",
  "apps/api/src/admin/staff-policy.ts": "Menjaga agar penghapusan/demosi serentak tidak menghilangkan owner aktif terakhir dalam satu transaksi.",
  "apps/api/src/realtime/realtime.ts": "Autentikasi room Socket.IO dan worker persistent outbox setelah commit.",
  "apps/api/src/uploads/uploads.controller.ts": "Upload owner-only: batas ukuran, validasi isi, re-encode WebP, nama acak dan audit.",
  "apps/api/prisma/seed.ts": "Perintah eksplisit untuk fixture outlet/menu/staf/meja demo; bukan data produksi otomatis.",
  "apps/api/prisma/bootstrap.ts": "Entry point bootstrap owner lama yang telah dinonaktifkan; mengarahkan operator ke bootstrap superadmin tanpa membuat data.",
  "apps/api/prisma/demo-assets.ts": "Membuat ilustrasi demo asli menjadi WebP hanya melalui seed eksplisit.",
  "apps/web/lib/api.ts": "Transport HTTP terpusat, cookie/error/idempotency header, mutasi dan multipart upload.",
  "apps/web/lib/hooks.ts": "Satu pola resource loading/reload/socket/polling dan action busy/error untuk halaman web.",
  "apps/web/lib/assets.ts": "URL gambar menu dengan fallback ilustrasi yang konsisten.",
  "apps/web/components/ui.tsx": "Primitif tampilan error, loading, badge, empty state dan label field.",
  "apps/web/components/dialog.tsx": "Dialog dengan focus trap, Escape dan pengembalian fokus untuk editor/pilihan menu.",
  "apps/web/components/staff-shell.tsx": "Shell staf: pemeriksaan identitas, navigasi berbasis kemampuan, profil dan logout.",
  "apps/web/components/line-items.tsx": "Satu renderer rincian pesanan di layar; cabang dapur tidak menghitung/menampilkan harga.",
  "apps/web/components/amount-summary.tsx": "Satu definisi baris subtotal/layanan/pajak/total untuk keranjang, tagihan dan thermal; tidak menghitung ulang uang.",
  "apps/web/components/image-upload-field.tsx": "Input gambar bersama dengan accept policy, action pending, reset input dan callback hasil upload.",
  "apps/web/components/order-documents.tsx": "Link KOT/koreksi dan peringatan cetak yang sama pada antrean/detail meja.",
  "apps/web/features/catalog/category-manager.tsx": "State/form kategori serta create/edit dan refresh; tidak disalin ke editor menu.",
  "apps/web/features/catalog/editor-model.ts": "Factory draft kosong menu/kelompok/opsi, menggunakan default schema yang sama.",
  "apps/web/features/catalog/menu-editor.tsx": "Editor satu menu, proyeksi read model, foto, label dan submit schema; memakai editor modifier bersama.",
  "apps/web/features/catalog/modifier-groups-editor.tsx": "Pengelolaan kelompok/opsi modifier; update group/option dan factory tidak diulang di halaman admin.",
  "apps/web/features/ordering/cart.ts": "Operasi cart murni: merge, jumlah, repricing, schema draft dan proyeksi request tanpa metadata tampilan.",
  "apps/web/features/ordering/use-cart-draft.ts": "Pemulihan draft menurut scope dan penyimpanan sinkron kunci retry sebelum request; mencegah penulisan ke meja lain.",
  "apps/web/features/ordering/use-order-cart.ts": "Orkestrasi cart/estimasi/review/submit dan aksi UI; digunakan oleh composer customer maupun kasir.",
  "apps/web/features/ordering/cart-tray.tsx": "Presentasi nampan, daftar item, ringkasan biaya, review dan tombol kirim dari controller bersama.",
  "apps/web/features/ordering/variant-dialog.tsx": "Pilihan varian/jumlah/catatan dengan quoteSelection dan batas yang sama seperti API.",
  "apps/web/features/ordering/catalog-order.tsx": "Composer katalog/keranjang reusable untuk pemesanan pelanggan dan input manual staf.",
  "apps/web/features/ordering/order-status.tsx": "Daftar/timeline order sendiri dengan status dan rincian item bersama.",
  "apps/web/features/pos/order-card.tsx": "Kartu operasional bersama untuk kasir/dapur dengan tipe payload dan tampilan harga yang terpisah.",
  "tests/cart.test.ts": "Regresi merge/quantity/reprice, payload, storage scope, proyeksi editor dan alasan.",
  "tests/domain.test.ts": "Regresi aturan uang, schema input, batas modifier dan transisi.",
  "tests/formatting.test.ts": "Memastikan batas hari dan jam menggunakan Asia/Jakarta, bukan timezone host.",
  "tests/origins.test.ts": "Memastikan allowlist localhost/LAN tidak menerima origin sembarang.",
  "tests/selection.test.ts": "Memastikan quote varian bersama menolak pilihan tidak valid dan menghitung tambahan.",
  "tests/integration/staff-policy.test.ts": "Race owner removal/demotion memakai PostgreSQL nyata dan transaksi serializable.",
  "tests/integration/workflow.test.ts": "Alur HTTP+PostgreSQL, isolasi guest/outlet, race order/bill/payment, printing, socket dan benchmark lokal.",
  "tests/e2e/workflow.spec.ts": "Chrome E2E alur customer-kasir, retry respons terputus, draft antar meja, upload dan concurrent form edits.",
};
const pagePurposes = {
  "/m/[slug]": "Pintu menu toko untuk takeaway tanpa meja; memakai CustomerMenu bersama QR meja.",
  "/": "Halaman pembuka DineFlow dan tautan staf.",
  "/staff/login": "Form login staf, menampilkan error dan mengarahkan sesuai peran.",
  "/pos": "Dashboard antrean kasir, filter serta ringkasan operasi.",
  "/pos/tables": "Daftar status meja dan pembukaan sesi/kode join.",
  "/pos/tables/[id]": "Detail sesi: pesanan manual, fulfillment, tagihan, pembayaran, kode join dan penutupan.",
  "/pos/transactions": "Pencarian dan paginasi histori tagihan/pembayaran serta dokumen.",
  "/kitchen": "Antrean dapur tanpa harga dan update persiapan/penyajian.",
  "/admin": "Laporan penjualan sukses, metode, menu terlaris dan audit.",
  "/admin/menu": "Merakit CategoryManager dan MenuEditor serta daftar/arsip katalog.",
  "/admin/tables": "Kelola meja, token dan QR unduh/cetak.",
  "/admin/staff": "Kelola staf, reset credential dan nonaktifkan sesuai guard server.",
  "/admin/settings": "Branding, biaya, metode pembayaran, printer, logo dan convenience mode.",
  "/m/[slug]/t/[token]": "Storefront customer: konteks QR/meja, join dan CatalogOrder.",
  "/m/[slug]/orders": "Halaman seluruh pesanan milik credential customer saat ini.",
  "/m/[slug]/orders/[token]": "Halaman satu status pesanan customer yang tetap diperiksa kepemilikannya.",
  "/print/[type]/[id]": "Template autentik KOT/bill/receipt, print/reprint dan konfirmasi hasil oleh staf.",
};
function webRoute(file) {
  const match = file.match(/^apps\/web\/app\/(.*?)(?:\/)?(page|layout)\.tsx$/);
  if (!match) return null;
  return { route: `/${match[1]}`.replace(/\/$/, "") || "/", kind: match[2] };
}
function purpose(file) {
  if (purposes[file]) return purposes[file];
  const route = webRoute(file);
  if (route) return route.kind === "layout" ? `Layout Next.js untuk ${route.route}; membungkus halaman turunannya${route.route === "/" ? " dengan HTML, metadata dan CSS global" : " dengan StaffShell bersama"}.` : pagePurposes[route.route] ?? `Entry halaman Next.js untuk ${route.route}.`;
  if (/\.controller\.ts$/.test(file)) return `Adaptor endpoint ${file.split("/").at(-2)}: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah.`;
  return "Lihat peran artefak pendukung dan mekanisme pemakaiannya di bagian inventaris non-modul.";
}
const symbolDescriptions = {
  locationLabel: "Menampilkan Meja atau Bawa pulang dari relasi lokasi nullable tanpa membuat meja fiktif.",
  canHandOverTakeaway: "Memeriksa pembayaran dan status yang boleh diserahkan langsung; server juga membatasi shortcut pada peran POS.",
  CustomerMenu: "Satu storefront untuk link toko dan meja; hanya mode pembatasan meja opsional yang menampilkan form kode.",
  NewSaleButton: "Membuat transaksi takeaway idempoten dan membuka composer kasir.",
  "TablesService.issueGuestAccess": "Menerbitkan atau memakai ulang identitas guest untuk sesi yang sudah ditentukan server.",
  "TablesService.replyAccess": "Memasang cookie guest dengan satu kebijakan keamanan dan lifetime.",
  "TablesService.joinTakeaway": "Membuat sesi tanpa meja atau memakai ulang sesi aktif milik guest untuk outlet yang sama.",
  "TablesService.openTakeaway": "Membuka penjualan manual tanpa meja melalui perintah idempoten kasir.",
  "TablesService.listTakeaway": "Mengambil penjualan takeaway aktif yang sudah berisi pesanan atau dibuka staf.",
  "TablesService.closeWithinTransaction": "Guard penutupan bersama di dalam transaksi untuk penutupan manual dan handover takeaway terakhir.",
  "PublicController.guestContext": "Mencocokkan identitas guest dengan konteks katalog toko/meja tanpa membuat sesi saat browsing.",
  "AuthService.identity": "Membaca dan memvalidasi sesi staf dari request untuk menentukan identitas yang berwenang.",
  "AuthService.publicUser": "Membentuk identitas staf publik tanpa hash password atau token sesi.",
  "AuthService.login": "Memverifikasi credential, membuat sesi staf dan memasang cookie autentikasi.",
  "AuthService.logout": "Mencabut sesi staf dan menghapus cookie autentikasi.",
  "TablesService.list": "Mengambil meja aktif beserta sesi, status order dan tagihan outlet.",
  "TablesService.open": "Membuka sesi makan beserta credential join melalui perintah idempoten.",
  "TablesService.join": "Memvalidasi akses meja dan membuat sesi guest untuk customer.",
  "TablesService.rotateCode": "Mengganti credential join meja dengan generator bersama.",
  "TablesService.guest": "Memvalidasi cookie guest dan keterikatannya pada sesi meja.",
  "TablesService.detail": "Mengambil detail sesi berizin beserta order dan status cetaknya.",
  "TablesService.close": "Menutup sesi setelah pemeriksaan syarat penyelesaian pesanan dan tagihan.",
  "OrdersService.submit": "Memvalidasi menu, pilihan, harga dan sesi lalu menyimpan order guest/kasir melalui satu jalur idempoten.",
  "OrdersService.list": "Mengambil antrean sesuai konteks kasir atau dapur dengan proyeksi data yang sesuai.",
  "OrdersService.own": "Mengambil status pesanan milik guest yang telah diverifikasi.",
  "OrdersService.transition": "Memvalidasi transisi status, membuat tiket terkait serta mencatat audit/event dalam transaksi.",
  "BillingService.issue": "Menerbitkan snapshot tagihan dari pesanan yang memenuhi syarat.",
  "BillingService.void": "Membatalkan tagihan dengan alasan dan pemeriksaan status dalam transaksi.",
  "BillingService.pay": "Mencatat pelunasan manual secara atomik dan idempoten.",
  "BillingService.history": "Membaca histori tagihan outlet dengan pagination bersama.",
  "PrintingService.document": "Mengambil snapshot KOT, bill atau receipt sesuai izin dan status pembayaran.",
  "PrintingService.attempt": "Memvalidasi dokumen lalu menyimpan percobaan cetak dan audit.",
  "PrintingService.outcome": "Memvalidasi dan menyimpan hasil percobaan cetak beserta audit.",
  "AdminService.category": "Menyimpan kategori katalog dalam lingkup outlet.",
  "AdminService.menu": "Menyimpan menu beserta konfigurasi kelompok dan opsi modifier.",
  "AdminService.archive": "Mengarsipkan menu agar tidak tersedia untuk pesanan baru.",
  "AdminService.table": "Menyimpan meja outlet beserta identitas akses publiknya.",
  "AdminService.removeTable": "Menonaktifkan meja setelah pemeriksaan kondisi sesi terkait.",
  "AdminService.staff": "Mengambil daftar staf outlet untuk pengelolaan owner.",
  "AdminService.saveStaff": "Menyimpan staf/role/password dengan kebijakan hashing dan perlindungan owner terakhir.",
  "AdminService.disableStaff": "Menonaktifkan staf dengan pemeriksaan owner terakhir dalam transaksi.",
  "AdminService.settings": "Menyimpan pengaturan outlet, branding, biaya, pembayaran dan printer.",
  "AdminService.report": "Mengagregasi penjualan yang lunas menurut rentang hari bisnis.",
  "AdminService.audit": "Mengambil jejak tindakan outlet dengan batas pagination bersama.",
  money: "Memformat angka menjadi Rupiah; formatter dibuat sekali.", formatTime: "Memformat jam/menit WIB untuk antrean.", formatDateTime: "Memformat tanggal dan waktu Indonesia di timezone bisnis.", businessDate: "Menghasilkan YYYY-MM-DD menurut hari bisnis Jakarta.", businessDayRange: "Menghasilkan batas awal/akhir hari laporan.",
  totals: "Menghitung biaya integer, pembulatan service/pajak dan total; server menjadi otoritas final.",
  quoteSelection: "Memeriksa min/max, duplikat, ketersediaan dan kepemilikan opsi lalu menghitung harga unit.", menuDraftFromItem: "Memproyeksikan katalog ke input editor memakai schema dan membuang metadata server.",
  canAccessArea: "Memeriksa izin area dari satu matriks role; UI dan backend memakai definisi yang sama.", staffPermissions: "Matriks role untuk POS, dapur dan admin.", transitions: "Graf transisi fulfillment yang diizinkan server.", nextFulfillment: "Aksi maju diturunkan dari graf, bukan graf kedua.", fulfillmentFlow: "Urutan timeline customer diturunkan dari daftar status.",
  paymentMethods: "Satu daftar nilai metode pembayaran untuk schema dan pilihan UI.", paymentMethodLabel: "Label pembayaran yang sama di berbagai layar/dokumen.",
  orderLimits: "Batas jumlah/line/modifier/catatan dan subtotal.", reasonLimits: "Batas panjang alasan tindakan.", modifierLimits: "Batas kelompok, opsi dan jumlah pilihan.", sessionLifetimes: "Umur staf, guest dan kode join; dipakai expiry DB serta cookie.", imageUploadPolicy: "Field, format, ukuran, pixel, dimensi dan kualitas upload gambar.", imageAccept: "Nilai accept input diturunkan dari format yang diizinkan.", paginationLimits: "Ukuran antrean/histori/audit dan batas halaman bersama.", isActiveSession: "Definisi sesi aktif OPEN/BILLING.", isVoidedOrder: "Definisi order REJECTED/CANCELLED yang dikecualikan dari tagihan.",
  hash: "SHA-256 untuk token/kode atau request hash, bukan hash password.", token: "Menghasilkan token acak opaque.", number: "Nomor dokumen dengan tanggal dan bagian acak.", ensure: "Guard bisnis yang menolak kondisi tidak sah.", audit: "Menyimpan audit di transaksi yang diberikan.", event: "Menyimpan outbox di transaksi yang diberikan.", parse: "Menjalankan schema dan membentuk error validasi HTTP.",
  "Database.serial": "Menjalankan transaksi SERIALIZABLE dengan retry konflik/backoff.", "Commands.run": "Mengklaim idempotency key, memeriksa hash dan menyimpan hasil bersama efek transaksi.",
  expiresAfter: "Menghitung expiry relatif dari satu durasi kebijakan.", createJoinCredentials: "Menghasilkan kode meja, hash dan expiry tanpa menyalin algoritmenya pada open/rotate.", hashPassword: "Satu kebijakan hash Argon2id.", verifyPassword: "Verifikasi hash Argon2.", ensureOwnerRemains: "Menghitung owner aktif lain dalam transaksi sebelum demosi/nonaktif.", isTrustedOrigin: "Memeriksa allowlist origin HTTP dan socket yang sama.",
  kitchenLines: "Mengambil ID/nama/jumlah/catatan/label opsi tanpa harga.", kitchenOrder: "Memproyeksikan antrean dapur, termasuk waktu ISO, tanpa data finansial.", attachPrintStatus: "Menggabungkan percobaan cetak terbaru ke order staf.", menuDetails: "Include Prisma menu dengan kelompok dan opsi.", orderDetails: "Include Prisma lines, KOT dan tiket koreksi.",
  api: "Satu transport HTTP bercredential dan normalisasi error.", mutate: "POST dengan idempotency header melalui api.", uploadImage: "Satu multipart upload: field dan endpoint sama untuk logo/foto.", useResource: "Memuat dan menyegarkan snapshot, termasuk socket/polling dan error/loading.", useAction: "Menjalankan aksi async dengan busy/error dan refresh opsional.", menuImageUrl: "URL foto atau fallback ilustrasi.",
  AmountSummary: "Baris biaya bersama untuk estimasi, bill dan thermal; nilai diterima dari caller.", LineItems: "Renderer item layar bersama; harga hanya pada cabang bertipe priced.", ImageUploadField: "Mengambil file, menjalankan transport bersama dan mengirim key ke editor.", Dialog: "Focus trap, Escape dan restore focus bersama.", StaffShell: "Identitas, navigasi capability dan logout untuk layout staf.", OrderDocuments: "Link dokumen dan peringatan cetak bersama.", ErrorMessage: "Pemberitahuan error konsisten dengan role alert.", Loading: "Tampilan loading bersama.", Badge: "Label status bersama.", Empty: "Empty state bersama.", Field: "Label dan kontainer input konsisten.",
  CatalogOrder: "Composer yang sama dipakai storefront customer dan pemesanan manual kasir.", CartTray: "Presentasi nampan dari controller, tidak menyimpan ulang aturan order.", VariantDialog: "Dialog pilihan yang membaca batas dan quote bersama.", useOrderCart: "Mengorkestrasi draft, review, estimate, reprice dan submit.", useCartDraft: "Menjaga scope storage dan menyimpan retry key sebelum request.", addCartItem: "Merge pilihan identik dan batas jumlah bersama.", changeCartQuantity: "Perubahan jumlah serta penghapusan line bila jumlah habis.", repriceCart: "Memperbarui preview dari katalog setelah review eksplisit.", cartOrderInput: "Membuang metadata tampilan dan membentuk payload schema.", cartStorageKey: "Memisahkan draft menurut outlet/meja/sesi.", emptyCartDraft: "Membuat state kosong baru tanpa berbagi array mutable.",
  CategoryManager: "Editor kategori dengan state/aksi tersendiri.", MenuEditor: "Editor menu memakai proyeksi schema, uploader dan editor modifier bersama.", ModifierGroupsEditor: "Editor kelompok dan opsi; perubahan field tidak menyalin algoritme map di setiap input.", newMenuDraft: "Default editor menu berasal dari schema.", newModifierGroup: "Membuat kelompok baru dengan opsi baru.", newModifierOption: "Default opsi dari schema editor.", OrderStatusView: "Timeline status sendiri yang memakai daftar status dan LineItems bersama.", OrderCard: "Kartu kasir/dapur dengan kontrak yang membatasi data harga.",
};
function describe(record) {
  if (symbolDescriptions[record.name]) return symbolDescriptions[record.name];
  const short = record.name.split(".").at(-1);
  if (symbolDescriptions[short] && !record.name.includes(".")) return symbolDescriptions[short];
  if (record.kind === "interface" || record.kind === "tipe") return "Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime.";
  if (record.kind === "skema") return "Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya.";
  if (record.kind === "kelas") return "Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah.";
  if (record.kind === "metode") return `Operasi ${short} milik ${record.name.split(".")[0]}; konteks dan tanggung jawab mengikuti deskripsi file.`;
  if (record.kind === "callback bernama" || record.name.includes(".")) return "Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan.";
  return record.exported.size ? "Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya." : "Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang.";
}
const externalRefs = record => record.refs.filter(ref => ref.file !== record.file);
function stats(refs) {
  return {
    files: new Set(refs.map(ref => ref.file)).size,
    call: refs.filter(ref => ref.kind === "call").length,
    new: refs.filter(ref => ref.kind === "new").length,
    jsx: refs.filter(ref => ref.kind === "jsx").length,
    type: refs.filter(ref => ref.kind === "type").length,
    value: refs.filter(ref => ref.kind === "value").length,
  };
}
const operations = summary => summary.call + summary.new + summary.jsx;
function splitStats(refs) { return {production:stats(refs.filter(ref=>!isTest(ref.file))),tests:stats(refs.filter(ref=>isTest(ref.file)))}; }
const link = (file, label=file) => `[${label}](<../${file}>)`;
const escape = value => String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
const counts = summary => `${summary.call} call, ${summary.new} new, ${summary.jsx} JSX, ${summary.type} tipe, ${summary.value} nilai`;

function decorators(node) {
  return ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
}
function decoratorInfo(node, wanted) {
  const decorator = decorators(node).find(value => ts.isCallExpression(value.expression) && text(value.expression.expression) === wanted);
  if (!decorator) return undefined;
  const argument = decorator.expression.arguments[0];
  return argument && ts.isStringLiteralLike(argument) ? argument.text : "";
}
function endpoints(source) {
  const result=[];
  for(const node of source.statements) if(ts.isClassDeclaration(node)) {
    const base=decoratorInfo(node,"Controller");if(base===undefined)continue;
    for(const member of node.members) if(ts.isMethodDeclaration(member)) for(const method of ["Get","Post","Patch","Delete","Put"]) {
      const suffix=decoratorInfo(member,method);if(suffix===undefined)continue;
      result.push({method:method.toUpperCase(),url:[API_PREFIX,base,suffix].filter(Boolean).join("/").replace(/\/+/g,"/"),name:`${text(node.name)}.${text(member.name)}`,line:lineOf(member)});
    }
  }
  return result;
}
const fileStats = new Map(typedFiles.map(file=>{
  const records=definitions.filter(record=>record.file===file);
  return [file,{records,...splitStats(records.flatMap(externalRefs))}];
}));
const directConsumers = file => moduleEdges.filter(edge => edge.to === file && edge.from !== file);
const publicRecords = definitions.filter(record=>record.exported.size||record.publicMember);
const digest=crypto.createHash("sha256");for(const file of typedFiles){digest.update(file+"\n");digest.update(fs.readFileSync(path.join(root,file)));}
const date=new Intl.DateTimeFormat("en-GB",{timeZone:BUSINESS_TIMEZONE,dateStyle:"full",timeStyle:"long"}).format(new Date());
const md=[];
const add=(...lines)=>md.push(...lines);
add("# Penjelasan File, Kode, dan Pemakaian Ulang DineFlow", "", `Snapshot audit: **${date}**.`, "", `Laporan ini dibuat oleh ${link("scripts/generate-reuse-report.mjs")}. Jalankan ulang dari root proyek:`, "", "```powershell", "node scripts/generate-reuse-report.mjs", "```", "", `Fingerprint sumber TypeScript/TSX: \`${digest.digest("hex")}\`.`, "");
add("## 1. Cara membaca jumlah reuse", "", "Angka di bawah adalah **lokasi referensi statis dalam kode saat snapshot dibuat**, bukan berapa kali pengguna menekan tombol atau fungsi berjalan di server.", "", "- **File pemakai produksi**: jumlah file berbeda di luar file definisi yang benar-benar mengacu pada simbol tersebut.", "- **File pemakai tes**: hitungan yang sama khusus folder `tests/`; tidak dicampur dengan produksi.", "- **call**: pemanggilan fungsi/metode; **new**: konstruksi eksplisit; **JSX**: tag pembuka/self-closing komponen, dihitung sekali tanpa tag penutup.", "- **tipe**: referensi compile-time, misalnya `OrderInput` atau tipe dependency constructor. Itu bukan eksekusi runtime.", "- **nilai**: callback, konstanta, metadata/decorator DI, dan akses nilai lain yang bukan call/new/JSX langsung. Konstanta yang dibaca berulang tetap satu definisi.", "- Impor, ekspor ulang, nama pada deklarasi, parameter dan tag penutup JSX tidak dihitung sebagai pemakaian simbol. Impor/re-export langsung dicatat terpisah untuk hubungan modul.", "- Alias impor dan barrel `@dineflow/contracts` dilacak ke deklarasi aslinya dengan TypeScript TypeChecker, bukan pencarian kata. Satu referensi hanya masuk ke satu definisi.", "- Reuse eksternal tidak dikurangi satu. Contoh: satu komponen dipasang pada dua file = 2 file pemakai, bukan 1.", "- Pemakaian lokal dicatat terpisah. Helper privat yang dipanggil dua kali dalam file sendiri tidak dilaporkan sebagai dua file pemakai eksternal.", "- Router Next.js, decorator NestJS, lifecycle, guard dan test runner memanggil kode secara dinamis. Halaman/endpoint dapat memiliki 0 call eksplisit tetapi tetap aktif; wiring-nya dijelaskan pada file terkait.", "- Jumlah per-file adalah gabungan lokasi simbol miliknya; jangan dijumlahkan lagi dengan tabel per-simbol karena itu akan menghitung data yang sama dua kali.", "- Artefak konfigurasi, SQL, CSS, gambar dan dokumentasi tidak diperlakukan sebagai fungsi TS. Referensi langsung yang bisa dibuktikan serta mekanisme pemuatannya dicatat terpisah; frekuensi runtime tidak ditebak.", "", "Yang tidak diaudit: dependensi pihak ketiga, `node_modules`, output build, cache, hasil tes, file gambar upload runtime, dan isi `.env` pribadi. File `.env.example` termasuk inventaris, tanpa menyalin rahasia lokal. `next-env.d.ts` dan `AGENTS.md` diberi label sebagai file dari tooling. Ini inventaris sumber saat ini, bukan klaim riwayat Git/siapa penulis setiap baris.", "");
add("## 2. Ringkasan cakupan", "", `- File sumber TS/TSX yang dianalisis: **${typedFiles.length}** (${typedFiles.filter(isTest).length} file tes, ${typedFiles.filter(file=>!isTest(file)).length} file aplikasi/konfigurasi TypeScript).`, `- Definisi ekspor/metode publik yang tercatat: **${publicRecords.length}**.`, `- Total definisi bernama yang tercatat termasuk helper/tipe privat: **${definitions.length}**.`, `- Impor/re-export langsung ke file lokal: **${moduleEdges.length} lokasi**.`, `- Artefak non-TS lainnya: **${inventory.filter(file=>!sourceSet.has(file)).length} file**.`, "", "Halaman, class/module DI dan file tes tidak harus memiliki banyak pemakai. DRY terutama memastikan pengetahuan/algoritme yang harus berubah bersama dimiliki satu sumber.", "");
add("## 3. Ringkasan file sumber", "", "`Operasi` = call + new + JSX eksternal produksi. `Tipe` dan `nilai` dipisahkan agar angka algoritme tidak dibesarkan oleh impor atau deklarasi tipe.", "", "| File | Fungsi utama | File produksi | File tes | Operasi produksi | Ref. tipe produksi | Ref. nilai produksi |", "|---|---|---:|---:|---:|---:|---:|");
for(const file of typedFiles){const item=fileStats.get(file);add(`| ${link(file)} | ${escape(purpose(file))} | ${item.production.files} | ${item.tests.files} | ${operations(item.production)} | ${item.production.type} | ${item.production.value} |`);}
add("", "## 4. Penjelasan satu per satu: kode, lokasi reuse dan jumlahnya", "");
for(const file of typedFiles){
  const item=fileStats.get(file);const source=sourceByName.get(file);const route=webRoute(file);
  add(`### ${file}`, "", purpose(file), "", `Sumber: ${link(file)}. Pemakai simbol eksternal: **${item.production.files} file produksi**, **${item.tests.files} file tes**.`, "", `Operasi/referensi eksternal produksi: ${counts(item.production)}. Tes: ${counts(item.tests)}.`, "");
  const dependencies=directConsumers(file);
  if(dependencies.length){add("Impor/re-export langsung ke file ini:","");for(const edge of dependencies)add(`- ${link(edge.from)} L${edge.line}: ${edge.kind}.`);add("");}
  if(file==="packages/contracts/src/index.ts")add("**Barrel, bukan implementasi kedua.** Angka impor langsung di atas menunjukkan siapa mengakses pintu publik; pemakaian fungsi/type tetap dicatat pada file definisi masing-masing. Karena file ini hanya re-export, hitungan simbol miliknya dapat 0 tanpa berarti kontrak tidak digunakan.","");
  if(route){
    const pages=typedFiles.filter(candidate=>{const child=webRoute(candidate);return child?.kind==='page'&&(route.route==='/'||child.route===route.route||child.route.startsWith(route.route+'/'));});
    add(route.kind==='page'?`**Wiring otomatis:** Next.js memuat file ini untuk route \`${route.route}\`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.`:`**Wiring otomatis:** Next.js menerapkan layout ini pada **${pages.length} entry halaman** di bawah \`${route.route}\`. Banyaknya render/request tidak diukur.`,"");
  }
  const routes=endpoints(source);if(routes.length){add("Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):","");for(const value of routes)add(`- \`${value.method} ${value.url}\` â†’ \`${value.name}\`, L${value.line}.`);add("");}
  if(isTest(file))add(file.startsWith('tests/support/') ? "**Wiring harness:** helper diimpor oleh file tes; bukan entry test runner tersendiri." : "**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.","");
  if(file.endsWith('/main.ts'))add("**Entry proses:** dijalankan oleh script dev/start atau CMD image API. Pendaftaran framework dan callback tidak seluruhnya muncul sebagai call TypeScript biasa.","");
  if(!item.records.length){add("Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.","");continue;}
  for(const record of item.records){
    const split=splitStats(externalRefs(record));const local=stats(record.refs.filter(ref=>ref.file===file));
    const visibility=record.exported.size?`ekspor ${[...record.exported].map(name=>'`'+name+'`').join(', ')}`:record.publicMember?"anggota class publik":"helper/tipe privat";
    add(`#### \`${record.name}\` â€” ${record.kind}`, "", `${describe(record)} Definisi L${record.line}; ${visibility}.`, "", `- Produksi eksternal: **${split.production.files} file**; ${counts(split.production)}.`, `- Tes eksternal: **${split.tests.files} file**; ${counts(split.tests)}.`, `- Di file sendiri: ${counts(local)}.`, "");
    const consumers=new Map();for(const ref of externalRefs(record)){if(!consumers.has(ref.file))consumers.set(ref.file,[]);consumers.get(ref.file).push(ref);}
    if(consumers.size){add("Lokasi pemakaian:","");for(const [consumer,refs]of[...consumers.entries()].sort(([a],[b])=>a.localeCompare(b))){const positions=[...new Set(refs.map(ref=>ref.line))].sort((a,b)=>a-b).map(line=>'L'+line).join(', ');add(`- ${link(consumer)} â€” ${isTest(consumer)?'tes':'produksi'}; ${counts(stats(refs))}; ${positions}.`);}add("");}
    else add("Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.","");
    if(record.kind==='metode'&&['canActivate','catch','onModuleInit','onModuleDestroy','handleConnection'].includes(record.name.split('.').at(-1)))add("Metode ini juga merupakan hook framework. Pemanggilan oleh NestJS/Socket.IO berada di luar hitungan call langsung proyek.","");
  }
}

const supportDescriptions={
  "packages/contracts/src/defaults.json":"Data prefix API, locale, currency dan timezone bersama; dapat dibaca generator Node tanpa build aplikasi.",
  "compose.postgres.yaml":"Definisi umum PostgreSQL yang diwarisi Compose dev/production; password dan exposure tetap milik lingkungan masing-masing.",
  "docs/DRY_BACKLOG.md":"Snapshot audit awal beserta status implementasi, keputusan kandidat opsional, dan hasil verifikasi refactor lanjutan.",
  "docs/flexible-ordering.md":"Alur toko tanpa meja, QR sederhana, kode opt-in, handover dan integritas retry serta migrasi fleksibilitas pemesanan.",
  "package.json":"Manifest root: perintah workspace, build, test, lint, typecheck dan audit ini. Dibaca pnpm/npm; scripts bukan hitungan pemanggilan fungsi TS.",
  "pnpm-lock.yaml":"Versi dependency yang terkunci; dibaca instalasi pnpm/frozen-lockfile, bukan implementasi aplikasi baru.",
  "pnpm-workspace.yaml":"Mendaftarkan apps/* dan packages/* serta daftar build dependency yang diizinkan.",
  "tsconfig.base.json":"Opsi TypeScript bersama yang diwarisi konfigurasi root dan workspace.",
  "tsconfig.json":"Pemeriksaan tipe tests/config root; mewarisi tsconfig.base.json.",
  "apps/api/tsconfig.json":"Kompilasi Node16, metadata decorator NestJS dan incremental API.",
  "apps/web/tsconfig.json":"Kompilasi tipe JSX/Next.js dengan resolusi bundler.",
  "packages/contracts/tsconfig.json":"Pemeriksaan/kompilasi kontrak bersama; build mengoverride opsi emit dari script package.",
  "apps/api/package.json":"Manifest dependency dan perintah API, Prisma generate/migrate/seed, dev compiler dan start.",
  "apps/web/package.json":"Manifest Next/React, dev/build/start dan typecheck web.",
  "packages/contracts/package.json":"Menetapkan pintu main/types @dineflow/contracts dan perintah build/typecheck.",
  "eslint.config.mjs":"Aturan lint proyek dan guard DRY untuk formatter, fetch, upload serta batas impor frontend.",
  "Dockerfile":"Build multi-stage bersama lalu target api/web; menjalankan aplikasi sebagai node dan menyiapkan penyimpanan gambar.",
  "compose.yaml":"PostgreSQL pengembangan, volume persisten dan healthcheck.",
  "compose.production.yaml":"Template stack postgres/api/web/Nginx, environment dan persistent volumes. Bukan bukti deploy produksi.",
  ".dockerignore":"Membatasi build context; khusus mengecualikan gambar runtime tanpa membuang src/uploads.",
  ".gitignore":"Mengecualikan dependency, build, rahasia environment, cache dan gambar runtime dari version control.",
  ".env.example":"Nama variabel dan contoh setup development. Disalin operator ke .env, bukan sumber rahasia produksi.",
  ".env.production.example":"Template variabel deployment dengan placeholder; bukan credential produksi.",
  ".github/workflows/ci.yml":"Workflow remote untuk setup, migrasi, lint/typecheck/test/build/integration/browser; eksekusi remote tidak dihitung oleh audit statis.",
  "infra/nginx/default.conf":"Reverse proxy web, API, upload dan upgrade Socket.IO untuk stack container.",
  "apps/api/prisma/schema.prisma":"Satu schema database dan sumber Prisma Client; diproses generate/migrate, bukan diimpor sebagai fungsi.",
  "apps/api/prisma/migrations/migration_lock.toml":"Metadata provider migrasi Prisma.",
  "apps/web/app/globals.css":"Token visual dan style bersama, storefront/staf/modal/nampan/thermal serta aturan responsif.",
  "apps/web/public/pastry.svg":"Ilustrasi SVG asli untuk hero/fallback dan input pembuatan gambar seed.",
  "apps/web/public/qr-meja-01.png":"Artefak QR Meja 01 demo pada alamat LAN saat dibuat; disajikan Next sebagai /qr-meja-01.png. Bukan komponen reusable atau bukti alamat jaringan tetap.",
  "apps/web/next-env.d.ts":"Deklarasi dari tooling Next.js; bukan business logic yang ditulis ulang.",
  "apps/web/AGENTS.md":"Instruksi tooling Next.js untuk pengembangan; bukan kode aplikasi/runtime.",
  "README.md":"Panduan setup, akun demo, struktur, pengujian dan batas operasional.",
  "IMPLEMENTATION_PLAN.md":"Catatan milestone, hasil implementasi dan tautan audit lanjutan.",
  "docs/architecture.md":"Penjelasan arsitektur, sumber kebenaran, transaksi, real-time dan keamanan.",
  "docs/assets.md":"Asal aset dan perbedaan ilustrasi dengan foto produk.",
  "docs/deployment.md":"Panduan deployment, bootstrap, backup/restore, rollback dan insiden.",
  "docs/dry-refactor.md":"Audit refactor, pemilik perilaku bersama dan hasil verifikasi.",
  "docs/limitations.md":"Batas implementasi dan readiness gates yang masih perlu diuji.",
  "docs/printer-setup.md":"Panduan driver, lebar kertas, preview, hasil fisik dan ketidakpastian browser printing.",
  "docs/product-spec.md":"Salinan spesifikasi pengguna; dokumen referensi, bukan kode executable/instruksi baru untuk audit ini.",
  "docs/testing.md":"Baseline dan panduan pengujian, benchmark serta restore.",
  "scripts/generate-reuse-report.mjs":"Generator laporan ini: TypeScript TypeChecker, analisis referensi/alias, dan inventaris non-modul. Tidak menjalankan operasi bisnis atau membaca .env pribadi.",
};
const migrationDescriptions={
  "20261203050554_initial":"Membuat tabel, hubungan dan indeks awal.",
  "20261203051240_ticket_snapshots":"Menambah snapshot KOT dan tabel tiket koreksi.",
  "20261203051741_branding_convenience":"Menambah logo/convenience mode dan mendukung sesi yang dibuka otomatis secara eksplisit.",
  "20261203060000_invariants":"Constraint status/nominal dan unique index untuk sesi/tagihan aktif.",
  "20261203061000_backfill_tickets":"Mengisi snapshot tiket lama agar cetak berikutnya stabil.",
  "20261203070000_query_indexes":"Indeks relasi menu/modifier/guest/order/line untuk query operasional.",
  "20261203071000_catalog_metadata":"Urutan tampilan dan label diet/alergen pada menu.",
  "20261203093000_flexible_ordering":"Relasi meja opsional pada transaksi dan default pemesanan QR tanpa kode; data pesanan/histori tetap dipertahankan.",
};
add("## 5. Inventaris satu per satu: konfigurasi, migrasi, aset dan dokumentasi", "", "Untuk file non-modul, angka di bawah hanya referensi file yang dapat dibuktikan. Tidak ada konversi palsu dari konfigurasi menjadi jumlah call runtime.", "");
for(const file of inventory.filter(file=>!sourceSet.has(file))){
  const migration=file.match(/migrations\/([^/]+)\/migration\.sql$/);
  const explanation=supportDescriptions[file]??(migration?migrationDescriptions[migration[1]]:"Artefak pendukung proyek; bukan fungsi TypeScript yang dieksekusi melalui impor.");
  add(`### ${file}`, "", explanation, "", `Lokasi: ${link(file)}.`, "");
  const refs=[...directConsumers(file),...assetEdges.filter(edge=>edge.to===file)];
  const extendsRefs=[];
  for(const configFile of inventory.filter(name=>/(^|\/)tsconfig[^/]*\.json$/.test(name))){try{const config=JSON.parse(fs.readFileSync(path.join(root,configFile),'utf8'));if(typeof config.extends==='string'&&relative(path.resolve(root,path.dirname(configFile),config.extends))===file)extendsRefs.push(configFile);}catch{/* Configuration can be JSONC; these current configs are plain JSON. */}}
  add(`Referensi impor/aset langsung dari TS: **${refs.length} lokasi**, **${new Set(refs.map(ref=>ref.from)).size} file**. Pewarisan tsconfig: **${extendsRefs.length} file**.`, "");
  for(const ref of refs)add(`- ${link(ref.from)} L${ref.line}: ${ref.kind??'referensi aset'}.`);
  for(const ref of extendsRefs)add(`- ${link(ref)}: properti \`extends\`.`);
  if(refs.length||extendsRefs.length)add("");
  if(migration)add("**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.","");
  if(file.startsWith('apps/web/public/'))add(`**Pemuat otomatis:** 1 pemetaan aset publik Next.js pada \`/${file.slice('apps/web/public/'.length)}\`. Jumlah request/scan pengguna tidak tersedia dalam audit sumber.`,"");
  if(file==='scripts/generate-reuse-report.mjs')add("**Pemakaian:** dijalankan melalui perintah Node di awal laporan atau script package `docs:reuse`. Ini alat dokumentasi; 0 impor TS bukan kode aplikasi yang tidak terpakai.","");
  if(file==='package.json'||file.endsWith('/package.json')){const manifest=JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));const scripts=Object.entries(manifest.scripts??{});add(`Script yang didefinisikan: **${scripts.length}**. Ini jumlah definisi script, bukan jumlah eksekusi.`,"");for(const [name,command]of scripts)add(`- \`${name}\`: \`${command}\`.`);add("");}
}
add("## 6. Contoh reuse penting dari hasil audit", "");
for(const [file,name]of[["packages/contracts/src/money.ts","totals"],["packages/contracts/src/catalog.ts","quoteSelection"],["apps/api/src/core/commands.ts","Commands.run"],["apps/api/src/core/database.ts","Database.serial"],["apps/web/components/amount-summary.tsx","AmountSummary"],["apps/web/components/image-upload-field.tsx","ImageUploadField"],["apps/web/features/ordering/catalog-order.tsx","CatalogOrder"],["apps/web/components/staff-shell.tsx","StaffShell"]]){
  const record=definitions.find(value=>value.file===file&&value.name===name);if(!record)throw new Error(`Missing key audit symbol ${name}`);const split=splitStats(externalRefs(record));add(`- **${name}**: ${split.production.files} file produksi; ${counts(split.production)}. ${describe(record)}`);
}
add("", "## 7. Batas interpretasi dan cara memperbarui", "", "- Angka adalah snapshot. Setelah kode dipindah/diubah, regenerasikan laporan; baris dan pemakai dapat berubah.", "- Pemanggilan dinamis lewat router, dependency injection, return callback, refleksi, script shell dan request eksternal tidak seluruhnya dapat dihitung sebagai direct call. Laporan menunjukkan callback/metadata dan wiring yang diketahui tanpa mengarang frekuensi eksekusi.", "- Generic/inferred type tertentu dapat menyamarkan target referensi. Ini audit struktur sumber menggunakan compiler, bukan profiling atau jaminan analisis dinamis lengkap.", "- Komponen yang digunakan satu kali tetap bisa menjadi pemisahan tanggung jawab yang baik. Reuse banyak bukan satu-satunya ukuran kualitas.", "- Tipe, nilai policy, call dan JSX tidak disamakan. Impor melalui barrel tidak dihitung dua kali sebagai implementasi baru.", "- Guard outlet, langkah transaksi finansial dan struktur layar/thermal yang berbeda sengaja tetap eksplisit; tidak dijadikan satu fungsi generik hanya agar teks terlihat lebih pendek.", "- Menjalankan generator hanya membaca sumber dan menulis Markdown ini. Ia tidak menjalankan tes, transaksi, seed, migrasi atau deployment. Hasil pengujian terpisah berada di dry-refactor.md/testing.md.", "");
fs.mkdirSync(path.join(root,"docs"),{recursive:true});
fs.writeFileSync(path.join(root,output),md.join("\n"));
const audit={sourceFiles:typedFiles.length,definitions:definitions.length,publicDefinitions:publicRecords.length,moduleEdges:moduleEdges.length,output,lines:md.length};
console.log(JSON.stringify(audit,null,2));
if(process.argv.includes('--json')){
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  fs.writeFileSync(path.join(root,'test-results/reuse-audit.json'),JSON.stringify({summary:audit,definitions:definitions.map(record=>({...Object.fromEntries(Object.entries(record).filter(([key])=>key!=="node")),exported:[...record.exported]})),moduleEdges,assetEdges},null,2));
}

