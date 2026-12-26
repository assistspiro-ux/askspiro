#!/usr/bin/env node
/**
 * Production verification for askspiro.com static site.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];

function walk(dir, acc = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === ".git" || name === "scripts") continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const allFiles = walk(root);
const siteFiles = allFiles.filter((f) => !f.endsWith("verify.mjs"));

const htmlFiles = siteFiles.filter((f) => f.endsWith(".html"));
const textBlob = siteFiles
  .filter((f) => /\.(html|css|js|txt|md|mjs)$/i.test(f))
  .map((f) => fs.readFileSync(f, "utf8"))
  .join("\n");

if (/dailygm/i.test(textBlob)) {
  errors.push("Found forbidden term 'dailygm' (case-insensitive) in site files.");
}

const bioV4Patterns = [
  /Sauce Wings/i,
  /Schlow Restaurant Group in Boston/i,
  /work as an independent restaurant consultant/i,
  /Independent Restaurant Consultant/,
];
for (const pattern of bioV4Patterns) {
  if (pattern.test(textBlob)) {
    errors.push(`Found outdated bio v4 wording: ${pattern}`);
  }
}
if (!/Sauce Burgers/i.test(textBlob)) {
  errors.push("Bio v5 wording missing: expected 'Sauce Burgers' in site files.");
}
if (!/locations in 4 states/i.test(textBlob)) {
  errors.push("Bio v5 wording missing: expected 'locations in 4 states' in site files.");
}

if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(textBlob)) {
  errors.push("Found external Google Fonts references.");
}

if (/apps\.grok\.bot/i.test(textBlob)) {
  errors.push("Found apps.grok.bot URL in site files (use askspiro.com only).");
}

for (const html of htmlFiles) {
  const rel = path.relative(root, html);
  const content = fs.readFileSync(html, "utf8");
  if (/noindex|nofollow/i.test(content)) {
    errors.push(`${rel}: must not contain noindex/nofollow for production.`);
  }
  if (!/<link\s+rel=["']canonical["'][^>]+href=["']https:\/\/askspiro\.com\//i.test(content)) {
    errors.push(`${rel}: missing canonical link to https://askspiro.com/...`);
  }
}

const robotsTxt = fs.readFileSync(path.join(root, "robots.txt"), "utf8");
if (!/^Allow:\s*\/\s*$/m.test(robotsTxt)) {
  errors.push("robots.txt must contain 'Allow: /'.");
}
if (!/Sitemap:\s*https:\/\/askspiro\.com\/sitemap\.xml/i.test(robotsTxt)) {
  errors.push("robots.txt must reference Sitemap: https://askspiro.com/sitemap.xml");
}
if (/^Disallow:\s*\/\s*$/m.test(robotsTxt)) {
  errors.push("robots.txt must not Disallow: / for production.");
}

const CANONICAL_SITEMAP_URLS = [
  "https://askspiro.com/",
  "https://askspiro.com/about/",
  "https://askspiro.com/ask/",
  "https://askspiro.com/privacy/",
  "https://askspiro.com/q/three-server-moves-instead-of-give-great-service/",
  "https://askspiro.com/q/stop-greeting-tables-with-menus/",
  "https://askspiro.com/q/seven-things-guests-fall-in-love-with-a-restaurant/",
  "https://askspiro.com/q/stop-asking-how-was-everything/",
];
const sitemapPath = path.join(root, "sitemap.xml");
if (!fs.existsSync(sitemapPath)) {
  errors.push("Missing sitemap.xml at repo root.");
} else {
  const sitemap = fs.readFileSync(sitemapPath, "utf8");
  for (const url of CANONICAL_SITEMAP_URLS) {
    if (!sitemap.includes(`<loc>${url}</loc>`)) {
      errors.push(`sitemap.xml missing URL: ${url}`);
    }
  }
}

const fontDir = path.join(root, "fonts");
const expectedFonts = [
  "instrument-serif-latin-400-normal.woff2",
  "eb-garamond-latin-400-normal.woff2",
  "eb-garamond-latin-400-italic.woff2",
  "eb-garamond-latin-500-normal.woff2",
  "eb-garamond-latin-600-normal.woff2",
  "public-sans-latin-400-normal.woff2",
  "public-sans-latin-500-normal.woff2",
  "public-sans-latin-600-normal.woff2",
];
for (const font of expectedFonts) {
  const p = path.join(fontDir, font);
  if (!fs.existsSync(p)) {
    errors.push(`Missing font file: fonts/${font}`);
  } else if (fs.statSync(p).size < 1000) {
    errors.push(`Font file too small or empty: fonts/${font}`);
  }
}

function parseJsonLd(htmlContent) {
  const blocks = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(htmlContent))) {
    try {
      blocks.push(JSON.parse(m[1].trim()));
    } catch (e) {
      errors.push(`Invalid JSON-LD: ${e.message}`);
    }
  }
  return blocks;
}

let sawPerson = false;
let sawWebsite = false;
for (const htmlPath of htmlFiles) {
  const htmlContent = fs.readFileSync(htmlPath, "utf8");
  for (const node of parseJsonLd(htmlContent)) {
    const items = node["@graph"] ? node["@graph"] : [node];
    for (const item of items) {
      if (item["@type"] === "Person") {
        sawPerson = true;
        if (item.jobTitle !== "Restaurant Consultant") {
          errors.push(`Person jobTitle mismatch in ${path.relative(root, htmlPath)}`);
        }
        const sameAs = item.sameAs || [];
        if (
          !sameAs.includes("https://x.com/Spirocks") ||
          !sameAs.includes("https://www.linkedin.com/in/spiropappadopoulos/")
        ) {
          errors.push(`Person sameAs URLs missing or incorrect in ${path.relative(root, htmlPath)}`);
        }
      }
      if (item["@type"] === "WebSite") {
        sawWebsite = true;
      }
    }
  }
}
if (!sawPerson) errors.push("No valid Person JSON-LD found.");
if (!sawWebsite) errors.push("No valid WebSite JSON-LD found.");

const formSource = fs.readFileSync(path.join(root, "js/ask-form.js"), "utf8");
if (!/Your first name/i.test(formSource)) {
  errors.push("Ask form missing 'Your first name' label.");
}
if (!/Keep my name off the site/i.test(formSource)) {
  errors.push("Ask form missing anonymity checkbox copy.");
}
if (!/name=["']company["']/i.test(formSource)) {
  errors.push("Ask form missing honeypot field.");
}
if (/type=["']email["']/i.test(formSource)) {
  errors.push("Ask form must not include type=\"email\".");
}
if (!/Outside the U\.S\./.test(formSource) && !fs.readFileSync(path.join(root, "js/states.js"), "utf8").includes("Outside the U.S.")) {
  errors.push("States list missing 'Outside the U.S.'");
}
const stateCount = (fs.readFileSync(path.join(root, "js/states.js"), "utf8").match(/"/g) || []).length / 2;
if (stateCount < 51) {
  warnings.push(`Expected 51 state entries + Outside the U.S.; found ~${stateCount} quoted strings.`);
}

const requiredHtml = ["index.html", "ask/index.html", "about/index.html", "privacy/index.html"];
for (const rel of requiredHtml) {
  if (!fs.existsSync(path.join(root, rel))) {
    errors.push(`Missing required page: ${rel}`);
  }
}

const PLACEHOLDER_KEY = "REPLACE_WITH_WEB3FORMS_ACCESS_KEY";
const configSource = fs.readFileSync(path.join(root, "js/config.js"), "utf8");
if (configSource.includes(PLACEHOLDER_KEY)) {
  errors.push("js/config.js still uses the placeholder WEB3FORMS_ACCESS_KEY.");
}
if (
  !/WEB3FORMS_ENDPOINT:\s*["']https:\/\/api\.web3forms\.com\/submit["']/.test(configSource)
) {
  errors.push('js/config.js must set WEB3FORMS_ENDPOINT to "https://api.web3forms.com/submit".');
}
const keyMatch = configSource.match(/WEB3FORMS_ACCESS_KEY:\s*["']([^"']+)["']/);
if (!keyMatch || keyMatch[1] === PLACEHOLDER_KEY || !keyMatch[1].trim()) {
  errors.push("js/config.js WEB3FORMS_ACCESS_KEY is not configured.");
} else if (
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(keyMatch[1])
) {
  errors.push("js/config.js WEB3FORMS_ACCESS_KEY is not a valid UUID.");
}

if (/questions-deletion@askspiro\.com/i.test(textBlob)) {
  errors.push("Remove placeholder deletion email (questions-deletion@askspiro.com) from site files.");
}
const privacyHtml = fs.readFileSync(path.join(root, "privacy/index.html"), "utf8");
if (/mailto:/i.test(privacyHtml)) {
  errors.push("privacy/index.html must not display a mailto: email address.");
}
if (!/\/ask\//.test(privacyHtml) || !/removal request/i.test(privacyHtml)) {
  errors.push("privacy/index.html must direct removal requests to the Ask Spiro form at /ask/.");
}

const launchPostsPath = path.join(root, "scripts", ".launch-posts.json");
const placeholderSlugs = [
  "strongest-server-guests-vs-boh",
  "should-i-promote-my-best-server-to-manager",
  "gm-wants-raise-before-slow-season",
  "worth-opening-second-location",
];
for (const slug of placeholderSlugs) {
  if (fs.existsSync(path.join(root, "q", slug))) {
    errors.push(`Placeholder post route still present: q/${slug}/`);
  }
}
let launchSlugs = [];
if (fs.existsSync(launchPostsPath)) {
  launchSlugs = JSON.parse(fs.readFileSync(launchPostsPath, "utf8")).map((p) => p.slug);
} else {
  launchSlugs = [
    "three-server-moves-instead-of-give-great-service",
    "stop-greeting-tables-with-menus",
    "seven-things-guests-fall-in-love-with-a-restaurant",
    "stop-asking-how-was-everything",
  ];
}
if (launchSlugs.length !== 4) {
  errors.push("Expected exactly 4 launch posts in scripts/.launch-posts.json.");
}
for (const slug of launchSlugs) {
  const postPath = path.join(root, "q", slug, "index.html");
  if (!fs.existsSync(postPath)) {
    errors.push(`Missing launch post: q/${slug}/index.html`);
  }
}
const headshot1 = path.join(root, "images", "spiro-headshot.jpg");
const headshot2 = path.join(root, "images", "spiro-headshot@2x.jpg");
for (const hp of [headshot1, headshot2]) {
  if (!fs.existsSync(hp) || fs.statSync(hp).size < 2000) {
    errors.push(`Missing or empty headshot: ${path.relative(root, hp)}`);
  }
}
if (/\bSP\b/.test(textBlob) && /portrait[^>]*aria-hidden[^>]*>SP</.test(textBlob)) {
  errors.push("SP initials placeholder still present in portrait markup.");
}

console.log("Ask Spiro verification");
console.log("Root:", root);
console.log("HTML pages:", htmlFiles.length);
if (warnings.length) {
  console.log("\nWarnings:");
  warnings.forEach((w) => console.log("  -", w));
}
if (errors.length) {
  console.log("\nFAILED (" + errors.length + "):");
  errors.forEach((e) => console.log("  -", e));
  process.exit(1);
}
console.log("\nAll checks passed.");
process.exit(0);