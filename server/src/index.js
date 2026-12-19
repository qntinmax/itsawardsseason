import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildBallot } from "../../shared/ballot.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");
const dataDir = process.env.DATA_DIR || path.join(repoRoot, "data");
const mediaDir = path.resolve(process.env.MEDIA_DIR || path.join(repoRoot, "media"));
const publicDir = path.resolve(process.env.PUBLIC_DIR || path.join(repoRoot, "server", "public"));
const port = Number(process.env.PORT || 80);

const ballot = buildBallot(dataDir);
const ballotJson = JSON.stringify(ballot);
const nominationCount = ballot.films.reduce((sum, film) => sum + film.nominations.filter((row) => !row.shortlist).length, 0);
const shortlistCount = ballot.films.reduce((sum, film) => sum + film.nominations.filter((row) => row.shortlist).length, 0);

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function inside(root, file) {
  return file === root || file.startsWith(root + path.sep);
}

function sendFile(res, file, cache) {
  res.writeHead(200, {
    "Content-Type": types[path.extname(file).toLowerCase()] || "application/octet-stream",
    "Content-Length": fs.statSync(file).size,
    "Cache-Control": cache,
  });
  fs.createReadStream(file).pipe(res);
}

function sendText(res, status, body) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(body);
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = decodeURIComponent(req.url.split("?")[0]);
  } catch {
    return sendText(res, 400, "Bad path");
  }

  if (url === "/ballot.json") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-cache",
    });
    res.end(ballotJson);
    return;
  }

  if (url.startsWith("/media/")) {
    const rel = url.slice("/media/".length);
    if (!rel || rel.includes("\0") || rel.includes("..")) return sendText(res, 400, "Bad path");
    const file = path.resolve(mediaDir, rel);
    if (!inside(mediaDir, file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return sendText(res, 404, "Not found");
    }
    return sendFile(res, file, "public, max-age=86400");
  }

  const rel = url === "/" ? "" : url.replace(/^\/+/, "").replace(/\/+$/, "");
  const candidates = rel
    ? [path.resolve(publicDir, rel), path.resolve(publicDir, rel, "index.html")]
    : [path.join(publicDir, "index.html")];
  for (const file of candidates) {
    if (!inside(publicDir, file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
    const base = path.basename(file);
    const cache = base === "index.html" || base === "articles.json" || base === "sitemap.xml" || base === "robots.txt"
      ? "no-cache"
      : "public, max-age=31536000, immutable";
    return sendFile(res, file, cache);
  }

  if (path.extname(url)) return sendText(res, 404, "Not found");
  const indexPath = path.join(publicDir, "index.html");
  if (!fs.existsSync(indexPath)) return sendText(res, 404, "Not found");
  return sendFile(res, indexPath, "no-cache");
});

server.listen(port, "0.0.0.0", () => {
  console.log(
    `ballot ready: ${ballot.awards.length} awards, ${ballot.films.length} films, ${ballot.people.length} people, ${nominationCount} nominations, ${shortlistCount} shortlist places`,
  );
  console.log(`listening on ${port}`);
});
