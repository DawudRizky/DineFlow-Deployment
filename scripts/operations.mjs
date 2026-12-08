/* global console */
import { spawn } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
  rm,
  stat,
} from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { resolve, relative, join } from "node:path";
import { parseArgs } from "node:util";
import { randomBytes, createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import {
  backupKey,
  checksum,
  encryptBackup,
  decryptBackup,
} from "./backup-crypto.mjs";
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    project: { type: "string" },
    "env-file": { type: "string" },
    "key-file": { type: "string" },
    directory: { type: "string" },
    image: { type: "string" },
    "allow-local-drill": { type: "boolean" },
  },
});
const command = positionals[0],
  tempRoot = resolve("tmp");
function required(name) {
  if (!values[name]) throw new Error(`Required --${name}`);
  return values[name];
}
async function run(args, output) {
  const child = spawn("docker", args, {
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stderr.resume();
  const completed = new Promise((res, rej) => {
    child.on("error", rej);
    child.on("close", (code) =>
      code === 0
        ? res()
        : rej(
            new Error(
              `Docker ${args[0]} ${args[0] === "exec" ? args[2] : ""} failed (exit ${code}); inspect service health`,
            ),
          ),
    );
  });
  let text = "";
  if (output)
    await Promise.all([
      completed,
      pipeline(
        child.stdout,
        createWriteStream(output, { flags: "wx", mode: 0o600 }),
      ),
    ]);
  else {
    child.stdout.on("data", (d) => {
      text += String(d);
    });
    await completed;
  }
  return text.trim();
}
async function scratch() {
  await mkdir(tempRoot, { recursive: true });
  return mkdtemp(join(tempRoot, "flowbase-ops-"));
}
async function cleanup(dir) {
  const child = relative(tempRoot, resolve(dir));
  if (!child || child.startsWith("..") || resolve(dir) === tempRoot)
    throw new Error("Unsafe cleanup path");
  await rm(dir, { recursive: true, force: true });
}
const summarySql = `SELECT json_build_object(
 'users',(SELECT count(*) FROM "User"),'memberships',(SELECT count(*) FROM "Membership"),
 'accounts',(SELECT count(*) FROM "FinancialAccount"),'journals',(SELECT count(*) FROM "Journal"),
 'entries',(SELECT count(*) FROM "LedgerEntry"),'payments',(SELECT count(*) FROM "Payment"),
 'refunds',(SELECT count(*) FROM "PaymentRefund"),'attachments',(SELECT count(*) FROM "JournalAttachment"),
 'balances',(SELECT coalesce(jsonb_object_agg("accountId",balance::text),'{}'::jsonb) FROM (SELECT "accountId",sum(amount) balance FROM "LedgerEntry" GROUP BY "accountId") b),
 'evidence',(SELECT coalesce(jsonb_object_agg(id::text,encode(sha256(content),'hex')),'{}'::jsonb) FROM "JournalAttachment"),
 'unbalanced',(SELECT count(*) FROM (SELECT j.id FROM "Journal" j LEFT JOIN "LedgerEntry" e ON e."journalId"=j.id GROUP BY j.id HAVING count(e.id)<2 OR sum(e.amount)<>0) bad),
 'negativeBalances',(SELECT count(*) FROM (SELECT a.id FROM "FinancialAccount" a JOIN "LedgerEntry" e ON e."accountId"=a.id WHERE a.type<>'COUNTERPART' GROUP BY a.id HAVING sum(e.amount)<0) bad),
 'badEvidence',(SELECT count(*) FROM "JournalAttachment" WHERE encode(sha256(content),'hex')<>digest OR octet_length(content)<>bytes),
 'overRefunded',(SELECT count(*) FROM (SELECT p.id FROM "Payment" p JOIN "Bill" b ON b.id=p."billId" JOIN "PaymentRefund" r ON r."paymentId"=p.id GROUP BY p.id,b.total HAVING sum(r.amount)>b.total) bad))::text;`;
const imageSummary = `const fs=require('fs'),path=require('path'),crypto=require('crypto');const root=process.argv[1];const files={};function walk(dir){for(const name of fs.readdirSync(dir).sort()){const p=path.join(dir,name),s=fs.lstatSync(p);if(s.isSymbolicLink())throw Error('Symlink in images');if(s.isDirectory())walk(p);else if(s.isFile())files[path.relative(root,p).replaceAll('\\\\','/')]=crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');}}walk(root);console.log(JSON.stringify(files));`;
async function main() {
  if (command === "keygen") {
    const file = resolve(required("key-file"));
    await mkdir(resolve(file, ".."), { recursive: true });
    await writeFile(file, randomBytes(32).toString("hex") + "\n", {
      flag: "wx",
      mode: 0o600,
    });
    console.log("Backup key created; keep it separate from backups");
    return;
  }
  const key = await backupKey(required("key-file"));
  if (command === "backup") {
    const project = required("project");
    if (!/^[a-z0-9][a-z0-9_-]+$/.test(project))
      throw new Error("Invalid project");
    const compose = [
      "compose",
      "--project-name",
      project,
      "--env-file",
      required("env-file"),
      "-f",
      "compose.production.yaml",
    ];
    const destination = resolve(required("directory"));
    await mkdir(destination, { recursive: true });
    const work = await scratch();
    try {
      await run(
        [
          ...compose,
          "exec",
          "-T",
          "postgres",
          "pg_dump",
          "-U",
          "dineflow",
          "-d",
          "dineflow",
          "-Fc",
        ],
        join(work, "db.dump"),
      );
      await run(
        [
          ...compose,
          "run",
          "--rm",
          "-T",
          "--no-deps",
          "--user",
          `${process.getuid?.() ?? 1000}:${process.getgid?.() ?? 1000}`,
          "--volume",
          `${work}:/backup`,
          "api",
          "node",
          "apps/api/dist/apps/api/prisma/storage-assets.js",
          "export",
          "--directory",
          "/backup/public-assets",
          "--tar",
        ],
        join(work, "images.tar"),
      );
      const artifacts = [];
      for (const file of ["db.dump", "images.tar"]) {
        const name = file + ".enc";
        await encryptBackup(join(work, file), join(destination, name), key);
        artifacts.push({
          name,
          sha256: await checksum(join(destination, name)),
          bytes: (await stat(join(destination, name))).size,
        });
      }
      // Source may continue receiving writes: restore verification checks the dump itself,
      // while this live summary is informational and must not be used as its snapshot.
      await writeFile(
        join(destination, "manifest.json"),
        JSON.stringify(
          { version: 1, createdAt: new Date().toISOString(), artifacts },
          null,
          2,
        ),
        { flag: "wx", mode: 0o600 },
      );
      console.log("Encrypted database and image backups completed");
    } finally {
      await cleanup(work);
    }
    return;
  }
  if (command === "restore-drill") {
    if (!values["allow-local-drill"])
      throw new Error(
        "Restore drill requires --allow-local-drill; never targets a live database",
      );
    const context = JSON.parse(await run(["context", "inspect"]));
    const endpoint = context[0]?.Endpoints?.docker?.Host ?? "";
    if (!endpoint.startsWith("npipe:") && !endpoint.startsWith("unix:"))
      throw new Error("Drill requires a local Docker context");
    const source = resolve(required("directory"));
    const manifest = JSON.parse(
      await readFile(join(source, "manifest.json"), "utf8"),
    );
    if (manifest.version !== 1 || manifest.artifacts?.length !== 2)
      throw new Error("Invalid backup manifest");
    const work = await scratch(),
      tag = randomBytes(6).toString("hex"),
      database = `flowbase-restore-drill-${tag}`,
      images = `flowbase-images-drill-${tag}`;
    const image = required("image");
    if (!/^[a-zA-Z0-9][a-zA-Z0-9./:@_-]*$/.test(image))
      throw new Error("Invalid image name");
    let started = false;
    try {
      for (const name of ["db.dump.enc", "images.tar.enc"]) {
        const entry = manifest.artifacts.find((a) => a.name === name);
        if (!entry || (await checksum(join(source, name))) !== entry.sha256)
          throw new Error("Encrypted backup checksum mismatch");
        await decryptBackup(
          join(source, name),
          join(work, name.slice(0, -4)),
          key,
        );
      }
      await writeFile(
        join(work, "database.env"),
        `POSTGRES_PASSWORD=${randomBytes(32).toString("hex")}\nPOSTGRES_USER=dineflow\nPOSTGRES_DB=dineflow\n`,
        { mode: 0o600 },
      );
      await run([
        "run",
        "-d",
        "--name",
        database,
        "--env-file",
        join(work, "database.env"),
        "postgres:17-alpine",
      ]);
      started = true;
      for (let i = 0; ; i++) {
        try {
          const ready = await run([
            "exec",
            database,
            "psql",
            "-U",
            "dineflow",
            "-d",
            "dineflow",
            "-At",
            "-c",
            "SELECT current_setting('listen_addresses')='*';",
          ]);
          if (ready !== "t")
            throw new Error("Database initialization is still running");
          break;
        } catch {
          if (i === 59)
            throw new Error("Restore database did not become ready");
          await delay(500);
        }
      }
      await run(["cp", join(work, "db.dump"), `${database}:/tmp/restore.dump`]);
      await run([
        "exec",
        database,
        "pg_restore",
        "-U",
        "dineflow",
        "-d",
        "dineflow",
        "--no-owner",
        "--exit-on-error",
        "/tmp/restore.dump",
      ]);
      const summary = JSON.parse(
        await run([
          "exec",
          database,
          "psql",
          "-U",
          "dineflow",
          "-d",
          "dineflow",
          "-At",
          "-c",
          summarySql,
        ]),
      );
      if (
        [
          summary.unbalanced,
          summary.negativeBalances,
          summary.badEvidence,
          summary.overRefunded,
        ].some((n) => n !== 0)
      )
        throw new Error(
          "Restored financial or evidence integrity check failed",
        );
      await run([
        "create",
        "--name",
        images,
        "--user",
        "0",
        "--entrypoint",
        "node",
        image,
        "-e",
        "require('fs').mkdirSync('/restore');require('child_process').execFileSync('tar',['-xf','/tmp/images.tar','-C','/restore']);" +
          imageSummary,
        "/restore",
      ]);
      await run(["cp", join(work, "images.tar"), `${images}:/tmp/images.tar`]);
      const publicImages = JSON.parse(await run(["start", "-a", images]));
      await writeFile(
        join(source, "restore-drill.json"),
        JSON.stringify(
          {
            checkedAt: new Date().toISOString(),
            database: {
              users: summary.users,
              memberships: summary.memberships,
              accounts: summary.accounts,
              journals: summary.journals,
              entries: summary.entries,
              payments: summary.payments,
              refunds: summary.refunds,
              attachments: summary.attachments,
              unbalanced: summary.unbalanced,
              negativeBalances: summary.negativeBalances,
              badEvidence: summary.badEvidence,
              overRefunded: summary.overRefunded,
              balanceDigest: createHash("sha256")
                .update(JSON.stringify(Object.entries(summary.balances).sort()))
                .digest("hex"),
              evidenceDigest: createHash("sha256")
                .update(JSON.stringify(Object.entries(summary.evidence).sort()))
                .digest("hex"),
            },
            publicImages: {
              count: Object.keys(publicImages).length,
              digest: createHash("sha256")
                .update(JSON.stringify(Object.entries(publicImages).sort()))
                .digest("hex"),
            },
          },
          null,
          2,
        ),
        { mode: 0o600 },
      );
      console.log(
        JSON.stringify({
          restored: true,
          journals: summary.journals,
          entries: summary.entries,
          attachments: summary.attachments,
          publicImages: Object.keys(publicImages).length,
        }),
      );
    } finally {
      if (started) await run(["rm", "-f", "-v", database]);
      await run(["rm", "-f", images]).catch(() => {});
      await cleanup(work);
    }
    return;
  }
  throw new Error(
    "Usage: operations.mjs keygen | backup | restore-drill (see production readiness guide)",
  );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Operation failed");
  process.exitCode = 1;
});
