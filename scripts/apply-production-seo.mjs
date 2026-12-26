#!/usr/bin/env node
/** Apply production canonical + Open Graph tags; remove preview robots/noindex. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PAGE_CANONICALS = [
  { file: "index.html", url: "https://askspiro.com/" },
  { file: "about/index.html", url: "https://askspiro.com/about/" },
  { file: "ask/index.html", url: "https://askspiro.com/ask/" },
  { file: "privacy/index.html", url: "https://askspiro.com/privacy/" },
  { file: "q/three-server-moves-instead-of-give-great-service/index.html", url: "https://askspiro.com/q/three-server-moves-instead-of-give-great-service/" },
  { file: "q/stop-greeting-tables-with-menus/index.html", url: "https://askspiro.com/q/stop-greeting-tables-with-menus/" },
  { file: "q/seven-things-guests-fall-in-love-with-a-restaurant/index.html", url: "https://askspiro.com/q/seven-things-guests-fall-in-love-with-a-restaurant/" },
  { file: "q/stop-asking-how-was-everything/index.html", url: "https://askspiro.com/q/stop-asking-how-was-everything/" },
];

function titleFromHtml(html) {
  const m = html.match(/<title>([\s\S]*?)<\/title>/i);
  return m ? m[1].trim() : "Ask Spiro";
}

function seoBlock(canonical, title) {
  const t = title.replace(/"/g, "&quot;");
  return (
    `<link rel="canonical" href="${canonical}">\n` +
    `<meta property="og:type" content="website">\n` +
    `<meta property="og:site_name" content="Ask Spiro">\n` +
    `<meta property="og:url" content="${canonical}">\n` +
    `<meta property="og:title" content="${t}">`
  );
}

for (const { file, url } of PAGE_CANONICALS) {
  const fp = path.join(root, file);
  let html = fs.readFileSync(fp, "utf8");
  html = html.replace(/<meta\s+name=["']robots["'][^>]*>\s*/gi, "");
  html = html.replace(/\s*<p class="preview-note">[\s\S]*?<\/p>/g, "");
  html = html.replace(/<link rel="canonical"[^>]*>\s*/gi, "");
  html = html.replace(/<meta property="og:[^"]+"[^>]*>\s*/gi, "");
  const title = titleFromHtml(html);
  const block = seoBlock(url, title);
  if (/<meta name="viewport"/i.test(html)) {
    html = html.replace(
      /(<meta name="viewport"[^>]*>)/i,
      `$1\n${block}`
    );
  } else {
    html = html.replace(/(<meta charset="utf-8">)/i, `$1\n${block}`);
  }
  fs.writeFileSync(fp, html);
  console.log("SEO:", file);
}