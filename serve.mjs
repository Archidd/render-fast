// 零依赖静态服务器：node scripts/serve.mjs [port]
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PORT = Number(process.argv[2] || process.env.PORT || 5180);
const HOST = process.env.HOST || "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8",
};

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);
      let pathname = decodeURIComponent(url.pathname);
      if (pathname === "/") pathname = "/index.html";
      const target = normalize(join(ROOT, pathname));
      if (!target.startsWith(ROOT + sep)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      let st;
      try {
        st = await stat(target);
      } catch {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("404 Not Found");
        return;
      }
      const file = st.isDirectory() ? join(target, "index.html") : target;
      const buf = await readFile(file);
      res.writeHead(200, {
        "content-type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
        "cache-control": "no-cache",
      });
      res.end(buf);
    } catch (err) {
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end(`500 ${err.message}`);
    }
  })
  .listen(PORT, HOST, () => {
    console.log(`\n  出图加速器\n  → http://${HOST}:${PORT}\n\n  Ctrl+C 停止\n`);
  });
