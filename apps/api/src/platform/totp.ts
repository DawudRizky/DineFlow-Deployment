import { createHmac, timingSafeEqual } from "node:crypto";
// RFC 4226/6238, SHA1, six digits and 30-second steps. No persistent plaintext secret.
export function totpCode(secret: string, step: number) {
    if (!/^[A-Z2-7]{32,64}$/.test(secret))
        throw new Error("Invalid MFA secret");
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let bits = 0, value = 0;
    const bytes: number[] = [];
    for (const char of secret) {
        value = (value << 5) | alphabet.indexOf(char);
        bits += 5;
        if (bits >= 8) {
            bits -= 8;
            bytes.push((value >>> bits) & 255);
        }
    }
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const mac = createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
    const offset = mac[mac.length - 1] & 15;
    return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}
export function verifyTotp(secret: string, code: string, now = Date.now()) {
    if (!/^\d{6}$/.test(code))
        return null;
    const step = Math.floor(now / 30000);
    for (const candidate of [step, step - 1, step + 1]) {
        if (timingSafeEqual(Buffer.from(totpCode(secret, candidate)), Buffer.from(code)))
            return candidate;
    }
    return null;
}
