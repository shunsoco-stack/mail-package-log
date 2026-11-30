import { once } from "node:events";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const host = "127.0.0.1";

const output = fileURLToPath(new URL("../../out/", import.meta.url));
const index = resolve(output, "index.html");
const notFound = resolve(output, "404.html");

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".woff2": "font/woff2",
};

export default async function serveExport(config) {
  const { port } = new URL(config.projects[0].use.baseURL);
  if (!(await stat(index).catch(() => null))?.isFile()) {
    throw new Error("Playwright requires a static export. Run npm run build first.");
  }

  const server = createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405).end();
      return;
    }

    try {
      const url = new URL(request.url, `http://${host}:${port}`);
      const pathname = decodeURIComponent(url.pathname);
      const routeFile = resolve(output, "." + pathname);
      const fromOutput = relative(output, routeFile);

      if (
        pathname.includes("\\") ||
        pathname.includes("\0") ||
        isAbsolute(fromOutput) ||
        fromOutput === ".." ||
        fromOutput.startsWith(".." + sep)
      ) {
        response.writeHead(400).end();
        return;
      }

      const route = await stat(routeFile).catch(() => null);
      if (route?.isDirectory() && !url.pathname.endsWith("/")) {
        response.writeHead(308, { location: url.pathname + "/" + url.search }).end();
        return;
      }

      const requestedFile = route?.isDirectory() ? resolve(routeFile, "index.html") : routeFile;
      const content = await readFile(requestedFile).catch(() => null);
      const file = content === null ? notFound : requestedFile;
      const body = content ?? (await readFile(notFound));

      response.writeHead(content === null ? 404 : 200, {
        "content-type": mimeTypes[extname(file)] ?? "application/octet-stream",
      });
      response.end(request.method === "HEAD" ? undefined : body);
    } catch {
      response.writeHead(400).end();
    }
  });
  server.listen(Number(port), host);
  await once(server, "listening");

  return () =>
    new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
}
