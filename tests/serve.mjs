// Tiny static server for tests. Applies the CSP from netlify.toml so CSP mistakes show up.
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve("public");
const html = fs.readFileSync("public/index.html", "utf8");
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
export function serve(port = 0) {
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("nf"); }
    res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream", "content-security-policy": csp, "cache-control": "no-cache" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => s.listen(port, "127.0.0.1", () => r(s)));
}
