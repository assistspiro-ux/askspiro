#!/usr/bin/env node
/**
 * One-off generator: finalized launch markdown → static post HTML.
 * Usage: node scripts/generate-launch-posts.mjs <md1> <md2> ...
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const POSTS_META = [
  { file: "01-three-server-moves.md", category: "Service", month: "December 2026" },
  { file: "02-stop-greeting-tables-with-menus.md", category: "Service", month: "December 2026" },
  { file: "03-seven-things-guests-fall-in-love-with.md", category: "Experience", month: "December 2026" },
  { file: "04-stop-asking-how-was-everything.md", category: "Guest experience", month: "December 2026" },
];

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error("Missing frontmatter");
  const fm = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(\w+):\s*(.+)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return { fm, body: m[2].trim() };
}

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineMd(text) {
  let out = escapeHtml(text);
  out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*(.+?)\*/g, "<em>$1</em>");
  return out;
}

function mdToAnswerHtml(body) {
  const lines = body.split(/\r?\n/);
  const parts = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "---") {
      i += 1;
      continue;
    }
    if (line.startsWith("# ")) {
      i += 1;
      continue;
    }
    if (line.startsWith(">")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        quoteLines.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      parts.push({ type: "letter", lines: quoteLines });
      continue;
    }
    if (line.startsWith("### ")) {
      parts.push({ type: "h3", text: line.slice(4) });
      i += 1;
      continue;
    }
    if (line.trim() === "") {
      i += 1;
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() !== "" && !lines[i].startsWith("#") && !lines[i].startsWith(">")) {
      para.push(lines[i]);
      i += 1;
    }
    parts.push({ type: "p", text: para.join(" ") });
  }

  let letterHtml = "";
  let answerParts = [];
  let inAnswer = false;
  for (const part of parts) {
    if (part.type === "letter") {
      letterHtml = '<div class="letter"><blockquote>\n';
      for (const ql of part.lines) {
        const t = ql.trim();
        if (!t) continue;
        if (t.startsWith("**Dear Spiro,**")) {
          letterHtml += "<p><strong>Dear Spiro,</strong></p>\n";
        } else if (t.startsWith("—")) {
          letterHtml += `<p>${inlineMd(t)}</p>\n`;
        } else {
          letterHtml += `<p>${inlineMd(t)}</p>\n`;
        }
      }
      letterHtml += "</blockquote></div>\n<hr class=\"brass-rule\">\n";
      inAnswer = true;
      continue;
    }
    if (inAnswer) answerParts.push(part);
  }

  let answerHtml = '<div class="answer">\n';
  for (const part of answerParts) {
    if (part.type === "h3") {
      answerHtml += `<h3>${inlineMd(part.text)}</h3>\n`;
    } else if (part.type === "p") {
      answerHtml += `<p>${inlineMd(part.text)}</p>\n`;
    }
  }
  answerHtml += "</div>\n";
  return letterHtml + answerHtml;
}

function readnextList(slug, allPosts) {
  const others = allPosts.filter((p) => p.slug !== slug);
  return others
    .map(
      (p) =>
        `<li><a href="/q/${p.slug}/">${escapeHtml(p.title)}</a><span>${escapeHtml(p.category)}</span></li>`
    )
    .join("\n      ");
}

function recentList(allPosts) {
  return allPosts
    .map((p) => `<li><a href="/q/${p.slug}/">${escapeHtml(p.title)}</a></li>`)
    .join("\n        ");
}

const BIO = `    <section class="bio" aria-label="About Spiro">
      <div class="portrait">
        <img src="/images/spiro-headshot.jpg" srcset="/images/spiro-headshot.jpg 1x, /images/spiro-headshot@2x.jpg 2x" alt="Spiro Pappadopoulos" width="92" height="92" loading="lazy" decoding="async">
      </div>
      <div>
        <p class="label">About the author</p>
        <h2>Spiro Pappadopoulos</h2>
        <p>I&rsquo;ve spent more than 25 years running restaurants. I opened Andolini&rsquo;s Restaurant in 1999 and owned it for 23 years, started Sauce Burgers, which is still serving at TD Garden, created 15sx, a craft cocktail bar in Andover, and since 2016 I&rsquo;ve been CEO of Schlow Restaurant Group with locations in 4 states. I also advocate for independent restaurants and support them as a consultant.</p>
        <p>Ask Spiro is where I answer the judgment calls: the ones that never show up in a report and that every GM and owner makes anyway. I went to Boston College and live in Greater Boston.</p>
        <p class="links"><a href="https://x.com/Spirocks">X</a><a href="https://www.linkedin.com/in/spiropappadopoulos/">LinkedIn</a><a href="/about/">More about Spiro</a></p>
      </div>
    </section>`;

function pageHtml(post, allPosts) {
  const content = mdToAnswerHtml(post.body);
  const titleEsc = escapeHtml(post.title);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="https://askspiro.com/q/${post.slug}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ask Spiro">
<meta property="og:url" content="https://askspiro.com/q/${post.slug}/">
<meta property="og:title" content="${titleEsc} — Ask Spiro">
<title>${titleEsc} — Ask Spiro</title>
<link rel="stylesheet" href="/css/site.css">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": "https://askspiro.com/#person",
  "name": "Spiro Pappadopoulos",
  "jobTitle": "Restaurant Consultant",
  "url": "https://askspiro.com/about/",
  "sameAs": ["https://x.com/Spirocks", "https://www.linkedin.com/in/spiropappadopoulos/"]
}
</script>
</head>
<body>
<header class="masthead">
  <div class="mast-row">
    <div class="mast-left">
      <a class="wordmark" href="/">Ask Spiro</a>
      <span class="vbar" aria-hidden="true"></span>
      <p class="tagline">Questions and judgment calls<br>from the restaurant floor</p>
    </div>
    <nav class="nav" aria-label="Main"><ul>
      <li><a href="/">Home / Q&amp;A</a></li>
      <li><a href="/ask/">Ask Spiro</a></li>
      <li><a href="/about/">About</a></li>
    </ul></nav>
    <a class="nav-jump" href="#ask-spiro-mobile">Ask Spiro <svg class="jump-arrow" width="11" height="13" viewBox="0 0 11 13" aria-hidden="true" focusable="false"><path d="M5.5 0.5v10.5M1.2 7.2l4.3 4.3 4.3-4.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
  </div>
  <p class="tagline-mobile">Questions and judgment calls from the restaurant floor</p>
  <div class="double-rule" aria-hidden="true"></div>
</header>
<main class="layout">
  <article>
    <p class="meta"><span>${escapeHtml(post.month)}</span><span class="sep">&middot;</span><span>${escapeHtml(post.category)}</span></p>
    <h1 class="title">${titleEsc}</h1>
${content}
${BIO}
    <div class="mobile-ask" id="ask-spiro-mobile"><hr class="short-rule"><aside class="reply-card" data-ask-spiro><div class="reply-inner"><h2>Ask Spiro</h2><div class="ornament" aria-hidden="true"><i></i></div><p class="prompt">Have a restaurant question? Send it in and I may answer it here.</p><div data-ask-form-mount></div><p class="note">I read every question, but I can&rsquo;t answer them all. If I answer yours on the site, I&rsquo;ll use your first name and state only. <a href="/privacy/">How your question is used</a></p></div></aside></div>
    <section class="readnext" aria-label="Read next"><div class="rule" aria-hidden="true"></div><h2>Read next</h2><ul>
      ${readnextList(post.slug, allPosts)}
    </ul></section>
  </article>
  <aside class="sidebar" id="ask-spiro"><aside class="reply-card" data-ask-spiro><div class="reply-inner"><h2>Ask Spiro</h2><div class="ornament" aria-hidden="true"><i></i></div><p class="prompt">Have a restaurant question? Send it in and I may answer it here.</p><div data-ask-form-mount></div><p class="note">I read every question, but I can&rsquo;t answer them all. If I answer yours on the site, I&rsquo;ll use your first name and state only. <a href="/privacy/">How your question is used</a></p></div></aside>
    <div class="recent"><h2>Recent questions</h2><ul>
        ${recentList(allPosts)}
    </ul></div></aside>
</main>
<footer class="footer"><div class="double-rule" aria-hidden="true"></div><div class="footer-row"><span>Ask Spiro &middot; Spiro Pappadopoulos</span><span><a href="/about/">About</a><a href="https://x.com/Spirocks">X</a><a href="https://www.linkedin.com/in/spiropappadopoulos/">LinkedIn</a></span></div></footer>
<script src="/js/config.js"></script><script src="/js/states.js"></script><script src="/js/ask-form.js"></script>
</body>
</html>`;
}

const uploads = process.argv[2] || "/home/ubuntu/.cursor/projects/agent/uploads";
const mdFiles = process.argv.slice(3);
const inputs =
  mdFiles.length > 0
    ? mdFiles
    : [
        path.join(uploads, "01-three-server-moves_911f.md"),
        path.join(uploads, "02-stop-greeting-tables-with-menus_e936.md"),
        path.join(uploads, "03-seven-things-guests-fall-in-love-with_5e82.md"),
        path.join(uploads, "04-stop-asking-how-was-everything_022d.md"),
      ];

const allPosts = [];
for (let idx = 0; idx < inputs.length; idx += 1) {
  const mdPath = inputs[idx];
  const raw = fs.readFileSync(mdPath, "utf8");
  const { fm, body } = parseFrontmatter(raw);
  const meta = POSTS_META[idx] || { category: "Q&A", month: "December 2026" };
  allPosts.push({
    slug: fm.slug,
    title: fm.title.replace(/^["']|["']$/g, ""),
    body,
    category: meta.category,
    month: meta.month,
  });
}
for (const post of allPosts) {
  const outDir = path.join(root, "q", post.slug);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "index.html"), pageHtml(post, allPosts));
  console.log("Wrote q/" + post.slug + "/index.html");
}

fs.writeFileSync(path.join(root, "scripts", ".launch-posts.json"), JSON.stringify(allPosts, null, 2));
console.log("Done:", allPosts.length, "posts");