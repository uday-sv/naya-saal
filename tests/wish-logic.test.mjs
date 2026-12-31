import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const htmlPath = path.resolve(process.cwd(), "index.html");
const html = fs.readFileSync(htmlPath, "utf8");

function extractInlineScript(source) {
  const match = source.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match, "Expected a single inline <script> tag in index.html");
  return match[1];
}

function loadPureHelpers() {
  const script = extractInlineScript(html);
  const themesMatch = script.match(/const THEMES = (\{[\s\S]*?\n        \});/);
  const quotesMatch = script.match(/const QUOTES = (\[[\s\S]*?\]);/);
  const fortunesMatch = script.match(/const FORTUNES = (\[[\s\S]*?\]);/);
  const sanitizeThemeMatch = script.match(/function sanitizeTheme\(raw\) \{[\s\S]*?\n        \}/);
  const sanitizeMatch = script.match(/function sanitizeName\(raw\) \{[\s\S]*?\n        \}/);
  const parseQuoteMatch = script.match(/function parseQuoteIndex\(raw, length\) \{[\s\S]*?\n        \}/);
  const pickMatch = script.match(/function pickNextQuoteIndex\(lastIndex, length, randomFn\) \{[\s\S]*?\n        \}/);
  const shareMatch = script.match(/function buildShareUrl\(name, baseHref, theme, quoteIndex\) \{[\s\S]*?\n        \}/);
  const slugMatch = script.match(/function slugifyFilename\(name\) \{[\s\S]*?\n        \}/);
  const countdownMatch = script.match(/function getCountdownState\(nowDate\) \{[\s\S]*?\n        \}/);

  assert.ok(themesMatch, "THEMES config should exist in index.html");
  assert.ok(quotesMatch, "QUOTES array should exist in index.html");
  assert.ok(fortunesMatch, "FORTUNES array should exist in index.html");
  assert.ok(sanitizeThemeMatch, "sanitizeTheme function should exist in index.html");
  assert.ok(sanitizeMatch, "sanitizeName function should exist in index.html");
  assert.ok(parseQuoteMatch, "parseQuoteIndex function should exist in index.html");
  assert.ok(pickMatch, "pickNextQuoteIndex function should exist in index.html");
  assert.ok(shareMatch, "buildShareUrl function should exist in index.html");
  assert.ok(slugMatch, "slugifyFilename function should exist in index.html");
  assert.ok(countdownMatch, "getCountdownState function should exist in index.html");

  const context = { MAX_NAME_LENGTH: 30, DEFAULT_THEME: "2018", URL, Date };
  vm.createContext(context);
  vm.runInContext(
    `
      const THEMES = ${themesMatch[1]};
      const QUOTES = ${quotesMatch[1]};
      const FORTUNES = ${fortunesMatch[1]};
      ${sanitizeThemeMatch[0]}
      ${sanitizeMatch[0]}
      ${parseQuoteMatch[0]}
      ${pickMatch[0]}
      ${shareMatch[0]}
      ${slugMatch[0]}
      ${countdownMatch[0]}
      globalThis.__exports = {
        THEMES,
        QUOTES,
        FORTUNES,
        sanitizeTheme,
        sanitizeName,
        parseQuoteIndex,
        pickNextQuoteIndex,
        buildShareUrl,
        slugifyFilename,
        getCountdownState
      };
    `,
    context
  );
  return context.__exports;
}

const {
  THEMES,
  QUOTES,
  FORTUNES,
  sanitizeTheme,
  sanitizeName,
  parseQuoteIndex,
  pickNextQuoteIndex,
  buildShareUrl,
  slugifyFilename,
  getCountdownState
} = loadPureHelpers();

test("is a single self-contained HTML file with no external script/stylesheet/image dependencies", () => {
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<link[^>]+rel=["']stylesheet["']/i);
  assert.doesNotMatch(html, /<img[^>]+src=/i);
  assert.doesNotMatch(html, /https?:\/\//i);
});

test("uses safe textContent rendering and never innerHTML/outerHTML/document.write", () => {
  const script = extractInlineScript(html);
  assert.match(script, /\.textContent\s*=/);
  assert.doesNotMatch(script, /\.innerHTML\b/);
  assert.doesNotMatch(script, /\.outerHTML\b/);
  assert.doesNotMatch(script, /document\.write\b/);
  assert.doesNotMatch(script, /insertAdjacentHTML\b/);
});

test("contains at least 40 unique original New Year quotes and 15 unique fortunes", () => {
  assert.ok(QUOTES.length >= 40, `Expected >= 40 quotes, got ${QUOTES.length}`);
  assert.equal(new Set(QUOTES.map((q) => q.trim())).size, QUOTES.length, "All quotes must be unique");
  assert.ok(FORTUNES.length >= 15, `Expected >= 15 fortunes, got ${FORTUNES.length}`);
  assert.equal(new Set(FORTUNES.map((f) => f.trim())).size, FORTUNES.length, "All fortunes must be unique");
});

test("sanitizeName trims, collapses whitespace, and caps at 30 chars safely", () => {
  assert.equal(sanitizeName("  Priya   Sharma  "), "Priya Sharma");
  assert.equal(sanitizeName("   "), "");
  assert.equal(sanitizeName(null), "");
  assert.equal(sanitizeName("<b>X</b>"), "<b>X</b>");
  const long = "A".repeat(45);
  assert.equal(sanitizeName(long).length, 30);
  const emojiName = "Priya" + "✨".repeat(40);
  assert.equal(Array.from(sanitizeName(emojiName)).length, 30);
});

test("parseQuoteIndex validates integer bounds safely", () => {
  assert.equal(parseQuoteIndex("0", QUOTES.length), 0);
  assert.equal(parseQuoteIndex(String(QUOTES.length - 1), QUOTES.length), QUOTES.length - 1);
  assert.equal(parseQuoteIndex(5, QUOTES.length), 5);
  assert.equal(parseQuoteIndex("-1", QUOTES.length), -1);
  assert.equal(parseQuoteIndex(String(QUOTES.length), QUOTES.length), -1);
  assert.equal(parseQuoteIndex("abc", QUOTES.length), -1);
  assert.equal(parseQuoteIndex(null, QUOTES.length), -1);
});

test("pickNextQuoteIndex never repeats the previous index", () => {
  for (let last = 0; last < QUOTES.length; last += 1) {
    const forced = pickNextQuoteIndex(last, QUOTES.length, () => last / QUOTES.length);
    assert.notEqual(forced, last, `Repeated index ${last}`);
    assert.ok(forced >= 0 && forced < QUOTES.length);
  }
  assert.equal(pickNextQuoteIndex(0, 1, () => 0), 0);
});

test("buildShareUrl preserves name, quote index, and optional theme cleanly", () => {
  const out = buildShareUrl("Priya", "https://example.github.io/ny2027/index.html?old=1#top", "2018", 7);
  assert.equal(out, "https://example.github.io/ny2027/index.html?name=Priya&q=7");
  const withDefaultNoQuote = buildShareUrl("Priya", "https://example.github.io/ny2027/", "2018", -1);
  assert.equal(withDefaultNoQuote, "https://example.github.io/ny2027/?name=Priya");
  const withY2k = buildShareUrl("Priya", "https://example.github.io/ny2027/", "y2k", 12);
  assert.equal(withY2k, "https://example.github.io/ny2027/?name=Priya&q=12&theme=y2k");
  const withEmo = buildShareUrl("Priya", "https://example.github.io/ny2027/", "emo", 0);
  assert.equal(withEmo, "https://example.github.io/ny2027/?name=Priya&q=0&theme=emo");
  const cleared = buildShareUrl("", "https://example.github.io/ny2027/index.html?name=Priya&q=3");
  assert.equal(cleared, "https://example.github.io/ny2027/index.html");
  const htmlLike = buildShareUrl("<b>Zoe</b>", "https://example.github.io/ny2027/", "2018", 999);
  assert.equal(htmlLike, "https://example.github.io/ny2027/?name=%3Cb%3EZoe%3C%2Fb%3E");
});

test("slugifyFilename produces safe lowercase PNG slugs", () => {
  assert.equal(slugifyFilename("Priya Sharma ✨"), "priya-sharma");
  assert.equal(slugifyFilename("   ✨  "), "friend");
  assert.equal(slugifyFilename("<b>Zoe</b>"), "b-zoe-b");
});

test("getCountdownState handles pre-2027, midnight window, and post-2027 next midnight", () => {
  const before = getCountdownState(new Date(2026, 11, 31, 23, 55, 10, 0));
  assert.equal(before.label, "Midnight 2027 in");
  assert.equal(before.display, "00:04:50");
  assert.equal(before.isMidnight, false);

  const arrived = getCountdownState(new Date(2027, 0, 1, 0, 5, 0, 0));
  assert.equal(arrived.isMidnight, true);
  assert.match(arrived.label, /2027/);

  const later = getCountdownState(new Date(2027, 0, 5, 22, 30, 0, 0));
  assert.equal(later.label, "Next midnight in");
  assert.equal(later.display, "01:30:00");
  assert.equal(later.isMidnight, false);
});

test("supports 2018 Cringe, Y2K Cyber, and MySpace Emo retro themes", () => {
  assert.deepEqual(Object.keys(THEMES), ["2018", "y2k", "emo"]);
  assert.equal(sanitizeTheme("y2k"), "y2k");
  assert.equal(sanitizeTheme("EMO"), "emo");
  assert.equal(sanitizeTheme("unknown"), "2018");
  assert.equal(sanitizeTheme(null), "2018");
  assert.match(html, /data-theme-choice="2018"/);
  assert.match(html, /data-theme-choice="y2k"/);
  assert.match(html, /data-theme-choice="emo"/);
  assert.match(html, /html\[data-theme="y2k"\]/);
  assert.match(html, /html\[data-theme="emo"\]/);
});

test("includes 6 parody ads, fortune button, midnight countdown, and 1080x1350 share card pipeline", () => {
  const adMatches = html.match(/class="parody-ad\b/g) || [];
  assert.equal(adMatches.length, 6);
  const labelMatches = html.match(/>parody ad</gi) || [];
  assert.equal(labelMatches.length, 6);
  const closeMatches = html.match(/class="ad-close-btn"/g) || [];
  assert.equal(closeMatches.length, 6);
  assert.match(html, /Just kidding! Happy New Year 🎉/);
  assert.match(html, /Tap for your 2027 fortune/);
  assert.match(html, /data-testid="midnight-countdown"/);
  assert.match(html, /const CARD_WIDTH = 1080;/);
  assert.match(html, /const CARD_HEIGHT = 1350;/);
  assert.match(html, /navigator\.canShare/);
  assert.match(html, /navigator\.share/);
  assert.match(html, /navigator\.clipboard/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /visibilitychange/);
});

test("includes autoplay-safe 8-bit Web Audio, minimal README.md, and GitHub Pages workflow", () => {
  assert.match(html, /id="music-toggle-btn"/);
  assert.match(html, /id="mute-toggle-btn"/);
  assert.match(html, /window\.AudioContext\s*\|\|\s*window\.webkitAudioContext/);
  assert.match(html, /ctx\.resume\(\)/);
  assert.match(html, /let musicPlaying = false;/);
  assert.match(html, /playSfx\("ad"\)/);
  assert.match(html, /playSfx\("wish"\)/);
  assert.match(html, /playSfx\("fortune"\)/);
  assert.match(html, /playSfx\("click"\)/);
  assert.match(html, /playSfx\("close"\)/);

  const readme = fs.readFileSync(path.resolve(process.cwd(), "README.md"), "utf8");
  assert.ok(fs.existsSync(path.resolve(process.cwd(), "logo.svg")), "logo.svg should exist");
  assert.match(readme, /src="logo\.svg"/);
  assert.match(readme, /https:\/\/uday-sv\.github\.io\/naya-saal\//);
  assert.match(readme, /Open the wish ✨/);
  const bullets = readme.match(/^- /gm) || [];
  assert.ok(bullets.length >= 3 && bullets.length <= 4, `Expected 3-4 bullets, got ${bullets.length}`);

  const workflow = fs.readFileSync(path.resolve(process.cwd(), ".github/workflows/deploy.yml"), "utf8");
  assert.match(workflow, /branches:\s*\["main"\]/);
  assert.match(workflow, /contents:\s*read/);
  assert.match(workflow, /pages:\s*write/);
  assert.match(workflow, /id-token:\s*write/);
  assert.match(workflow, /^\s*verify:/m);
  assert.match(workflow, /^\s*deploy:/m);
  assert.match(workflow, /needs:\s*verify/);
  assert.match(workflow, /cp index\.html _site\/index\.html/);
  assert.match(workflow, /touch _site\/\.nojekyll/);
  assert.match(workflow, /path:\s*"_site"/);
  assert.doesNotMatch(workflow, /enablement:\s*true/);
  assert.match(workflow, /actions\/checkout@v4/);
  assert.match(workflow, /actions\/configure-pages@v5/);
  assert.match(workflow, /actions\/upload-pages-artifact@v3/);
  assert.match(workflow, /actions\/deploy-pages@v4/);
});
