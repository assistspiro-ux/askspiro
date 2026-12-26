#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const posts = JSON.parse(
  fs.readFileSync(path.join(root, "scripts", ".launch-posts.json"), "utf8")
);
const featured = posts[0];
const postHtml = fs.readFileSync(
  path.join(root, "q", featured.slug, "index.html"),
  "utf8"
);
const articleMatch = postHtml.match(/<article>([\s\S]*?)<\/article>/);
if (!articleMatch) throw new Error("article not found");
let article = articleMatch[1];
article = article.replace(
  /<h1 class="title">([\s\S]*?)<\/h1>/,
  `<h1 class="title"><a href="/q/${featured.slug}/" style="color:inherit;text-decoration:none">$1</a></h1>`
);
article = article.replace(
  /<p class="meta">[\s\S]*?<\/p>/,
  `<p class="meta"><span>${featured.month}</span><span class="sep">&middot;</span><span>Featured</span><span class="sep">&middot;</span><span>${featured.category}</span></p>`
);

const archiveItems = posts
  .slice(1)
  .map(
    (p) =>
      `<li><a href="/q/${p.slug}/">${p.title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</a><span>${p.category}</span></li>`
  )
  .join("\n        ");

const readnextItems = posts
  .slice(1)
  .map(
    (p) =>
      `<li><a href="/q/${p.slug}/">${p.title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</a><span>${p.category}</span></li>`
  )
  .join("\n        ");

const recentItems = posts
  .map(
    (p) =>
      `<li><a href="/q/${p.slug}/">${p.title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</a></li>`
  )
  .join("\n        ");

article = article.replace(
  /<section class="readnext"[\s\S]*?<\/section>/,
  `<section class="archive" aria-label="Q&amp;A archive">
      <h2>More from Ask Spiro</h2>
      <ul>
        ${archiveItems}
      </ul>
    </section>

    <section class="readnext" aria-label="Read next">
      <div class="rule" aria-hidden="true"></div>
      <h2>Read next</h2>
      <ul>
        ${readnextItems}
      </ul>
    </section>`
);

let index = fs.readFileSync(path.join(root, "index.html"), "utf8");
index = index.replace(/<main class="layout">[\s\S]*?<\/main>/, `<main class="layout">\n  <article>${article}  </article>\n\n  <aside class="sidebar" id="ask-spiro">
    <aside class="reply-card" data-ask-spiro aria-labelledby="ask-spiro-heading">
      <div class="reply-inner">
        <h2 id="ask-spiro-heading">Ask Spiro</h2>
        <div class="ornament" aria-hidden="true"><i></i></div>
        <p class="prompt">Have a restaurant question? Send it in and I may answer it here.</p>
        <div data-ask-form-mount></div>
        <p class="note">I read every question, but I can&rsquo;t answer them all. If I answer yours on the site, I&rsquo;ll use your first name and state only. <a href="/privacy/">How your question is used</a></p>
      </div>
    </aside>

    <div class="recent">
      <h2>Recent questions</h2>
      <ul>
        ${recentItems}
      </ul>
    </div>
  </aside>\n</main>`);

index = index.replace(
  /<meta name="description" content="[^"]*">/,
  '<meta name="description" content="Ask Spiro — judgment calls and operational answers for restaurant owners and GMs (private preview).">'
);
index = index.replace(/\s*<p class="preview-note">[\s\S]*?<\/p>/g, "");

fs.writeFileSync(path.join(root, "index.html"), index);
console.log("Updated index.html");