// Lokalny serwer backendu bez Vercel CLI: `npm run dev:api` (port 3000).
// Tłumaczy żądanie Node (http) na Web API Request i woła ten sam handler co Vercel.
import { createServer } from "node:http";
import { Readable } from "node:stream";
import handler from "../api/analyze.js";

const PORT = Number(process.env.PORT ?? 3000);

createServer((incoming, outgoing) => {
  const chunks: Buffer[] = [];
  incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
  incoming.on("end", () => {
    void (async () => {
      const url = new URL(incoming.url ?? "/", `http://localhost:${PORT}`);
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (typeof value === "string") headers.set(name, value);
      }
      headers.set("x-real-ip", incoming.socket.remoteAddress ?? "local");

      const method = incoming.method ?? "GET";
      const request = new Request(url, {
        method,
        headers,
        ...(method === "POST" ? { body: Buffer.concat(chunks) } : {}),
      });

      const response =
        url.pathname === "/api/analyze"
          ? await handler.fetch(request)
          : new Response("Not found", { status: 404 });

      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      // Strumień postępu przekazujemy na bieżąco, nie dopiero po zakończeniu analizy.
      if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
      else outgoing.end();
    })();
  });
}).listen(PORT, () => {
  console.info(`API: http://localhost:${PORT}/api/analyze`);
});
