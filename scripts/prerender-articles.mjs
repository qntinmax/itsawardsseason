import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "web", "dist");
const site = "https://itsawardsseason.com";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function plain(html) {
  return String(html)
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

function articleBody(article) {
  return `
    <article class="piece">
      <p class="kicker">${esc(article.kicker)}</p>
      <h1>${esc(article.title)}</h1>
      <p class="lede">${esc(article.description)}</p>
      <nav class="on-this" aria-label="On this article">
        <p class="on-this-title">On this article</p>
        <ul class="topic-list">
          ${article.topics.map((topic) => `<li><a href="?topic=${encodeURIComponent(topic.id)}">${esc(topic.question)}</a></li>`).join("")}
        </ul>
      </nav>
      ${article.topics.map((topic) => `<section class="topic-block" id="${esc(topic.id)}"><h2>${esc(topic.question)}</h2>${topic.html}</section>`).join("")}
    </article>`;
}

function journalBody(articles) {
  const featured = articles.find((article) => article.featured) || articles[0];
  const groups = [
    ["Explainers", articles.filter((article) => article.kind === "explainer" && article !== featured)],
    ["Films", articles.filter((article) => article.kind === "film")],
    ["People", articles.filter((article) => article.kind === "person")],
    ["Categories", articles.filter((article) => article.kind === "category")],
  ];
  return `
    <section class="journal">
      <a class="journal-feature" href="/articles/${esc(featured.slug)}">
        <span class="journal-cover"><strong>${esc(featured.kicker)}</strong></span>
        <span class="journal-feature-copy">
          <h1>${esc(featured.title)}</h1>
          <p>${esc(featured.description)}</p>
        </span>
      </a>
      ${groups.map(([label, items]) => `
        <section class="journal-group">
          <h2>${label}</h2>
          <ul class="journal-list">
            ${items.map((article) => `<li><a href="/articles/${esc(article.slug)}">${esc(article.title)}</a><p>${esc(article.description)}</p></li>`).join("")}
          </ul>
        </section>`).join("")}
    </section>`;
}

function page({ title, description, canonical, schema, body, assets }) {
  const json = JSON.stringify(schema).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <link rel="icon" href="/favicon.svg" />
    ${assets}
    <script type="application/ld+json">${json}</script>
  </head>
  <body>
    <div id="root">
      <div class="shell">
        <header class="top">
          <a class="wordmark" href="/"><span class="wordmark-line">It's awards season</span></a>
          <nav class="sections" aria-label="Sections">
            <a class="section-link" href="/">Films</a>
            <a class="section-link on" href="/articles">Articles</a>
          </nav>
        </header>
        <p class="site-line">Follow, track, and compare the awards contenders.</p>
        <main>${body}</main>
      </div>
    </div>
  </body>
</html>
`;
}

const shell = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const assets = [...shell.matchAll(/<link rel="stylesheet"[^>]*>|<script type="module"[^>]*><\/script>/g)]
  .map((match) => match[0])
  .join("\n    ");
if (!assets.includes("stylesheet") || !assets.includes("script")) {
  throw new Error("Built index.html is missing the stylesheet or the module script");
}

const { published, articles } = JSON.parse(fs.readFileSync(path.join(root, "web", "public", "articles.json"), "utf8"));

function schemaFor(article, canonical) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: published,
    dateModified: published,
    author: {
      "@type": "Organization",
      name: "It's awards season",
      url: `${site}/`,
    },
    mainEntityOfPage: canonical,
    articleBody: article.topics.map((topic) => `${topic.question} ${plain(topic.html)}`).join("\n\n"),
  };
}

for (const article of articles) {
  const canonical = `${site}/articles/${article.slug}/`;
  const html = page({
    title: `${article.title} · It's awards season`,
    description: article.description,
    canonical,
    schema: schemaFor(article, canonical),
    body: articleBody(article),
    assets,
  });
  const dir = path.join(dist, "articles", article.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}

const journalCanonical = `${site}/articles/`;
const journalHtml = page({
  title: "Articles · It's awards season",
  description: "Questions this season’s ballot can answer, and a few explainers for the categories on it.",
  canonical: journalCanonical,
  schema: {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Articles",
    description: "Questions this season’s ballot can answer, and a few explainers for the categories on it.",
    url: journalCanonical,
  },
  body: journalBody(articles),
  assets,
});
fs.mkdirSync(path.join(dist, "articles"), { recursive: true });
fs.writeFileSync(path.join(dist, "articles", "index.html"), journalHtml);

const urls = [`${site}/`, journalCanonical, ...articles.map((article) => `${site}/articles/${article.slug}/`)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(dist, "sitemap.xml"), sitemap);
fs.writeFileSync(path.join(dist, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
console.log(`prerendered ${articles.length} articles, sitemap, and robots.txt`);
