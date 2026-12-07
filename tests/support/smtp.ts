import { createServer, type Socket } from "node:net";
export async function smtpReceiver() {
  const messages: string[] = [];
  const sockets = new Set<Socket>();
  let reject = false;
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.setEncoding("utf8");
    socket.write("220 test.local ESMTP\r\n");
    let buffer = "";
    let data: string[] | null = null;
    socket.on("data", (chunk) => {
      buffer += chunk;
      let at: number;
      while ((at = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        if (data) {
          if (line === ".") {
            if (reject) socket.write("550 rejected for test\r\n");
            else {
              messages.push(data.join("\r\n"));
              socket.write("250 queued\r\n");
            }
            data = null;
          } else data.push(line.startsWith("..") ? line.slice(1) : line);
          continue;
        }
        if (/^EHLO|^HELO/i.test(line))
          socket.write("250-test.local\r\n250 PIPELINING\r\n");
        else if (/^DATA/i.test(line)) {
          data = [];
          socket.write("354 send data\r\n");
        } else if (/^QUIT/i.test(line)) {
          socket.end("221 bye\r\n");
        } else socket.write("250 OK\r\n");
      }
    });
    socket.on("error", () => {
      /* Test peer disconnects are expected. */
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("SMTP test port missing");
  return {
    port: address.port,
    messages,
    reject(value: boolean) {
      reject = value;
    },
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
export function resetTokenFromMail(message: string) {
  const decoded = message
    .replace(/=\r?\n/g, "")
    .replace(/=([a-f0-9]{2})/gi, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
  const raw = decoded.match(/#token=([a-zA-Z0-9_-]{43})/);
  if (!raw) throw new Error("Reset link missing from test SMTP message");
  return raw[1];
}
