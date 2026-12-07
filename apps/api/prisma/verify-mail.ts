import nodemailer from "nodemailer";
import { RecoveryService } from "../src/auth/recovery.service";
import { Database } from "../src/core/database";
async function main() {
  const db = new Database();
  let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
  try {
    const settings = new RecoveryService(db).configuration();
    if (!settings) throw new Error("Incomplete configuration");
    const { from: _from, ...smtp } = settings;
    transport = nodemailer.createTransport({
      ...smtp,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false,
    });
    await transport.verify();
    process.stdout.write(
      "SMTP connection, TLS and authentication verified. No email was sent.\n",
    );
  } catch {
    process.stderr.write(
      "SMTP verification failed. Check SMTP settings, TLS, APP_ORIGIN and LINK_TOKEN_KEY. No secrets were logged.\n",
    );
    process.exitCode = 1;
  } finally {
    transport?.close();
    await db.$disconnect();
  }
}
void main();
