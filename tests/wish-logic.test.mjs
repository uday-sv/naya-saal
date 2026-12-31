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
  const sanitizeThemeMatch = script.match(/function sanitizeTheme\(raw\) \{[\s\S]*?\n        \}/);
  const sanitizeMatch = script.match(/function sanitizeName\(raw\) \{[\s\S]*?\n        \}/);
  const pickMatch = script.match(/function pickNextQuoteIndex\(lastIndex, length, randomFn\) \{[\s\S]*?\n        \}/);
  const shareMatch = script.match(/function buildShareUrl\(name, baseHref, theme\) \{[\s\S]*?\n        \}/);

  assert.ok(themesMatch, "THEMES config should exist in index.html");
  assert.ok(quotesMatch, "QUOTES array should exist in index.html");
  assert.ok(sanitizeThemeMatch, "sanitizeTheme function should exist in index.html");
  assert.ok(sanitizeMatch, "sanitizeName function should exist in index.html");
  assert.ok(pickMatch, "pickNextQuoteIndex function should exist in index.html");
  assert.ok(shareMatch, "buildShareUrl function should exist in index.html");

  const context = { MAX_NAME_LENGTH: 30, DEFAULT_THEME: "2018", URL };
  vm.createContext(context);
  vm.runInContext(
    `
      const THEMES = ${themesMatch[1]};
      const QUOTES = ${quotesMatch[1]};
      ${sanitizeThemeMatch[0]}
      ${sanitizeMatch[0]}
      ${pickMatch[0]}
      ${shareMatch[0]}
      globalThis.__exports = { THEMES, QUOTES, sanitizeTheme, sanitizeName, pickNextQuoteIndex, buildShareUrl };
    `,
    context
  );
  return context.__exports;
}

const { THEMES, QUOTES, sanitizeTheme, sanitizeName, pickNextQuoteIndex, buildShareUrl } = loadPureHelpers();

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

test("contains at least 40 unique original New Year quotes", () => {
  assert.ok(QUOTES.length >= 40, `Expected >= 40 quotes, got ${QUOTES.length}`);
  const unique = new Set(QUOTES.map((q) => q.trim()));
  assert.equal(unique.size, QUOTES.length, "All quotes must be unique");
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

test("pickNextQuoteIndex never repeats the previous index", () => {
  for (let last = 0; last < QUOTES.length; last += 1) {
    // Force worst-case random values that hit lastIndex
    const forced = pickNextQuoteIndex(last, QUOTES.length, () => last / QUOTES.length);
    assert.notEqual(forced, last, `Repeated index ${last}`);
    assert.ok(forced >= 0 && forced < QUOTES.length);
  }
  assert.equal(pickNextQuoteIndex(0, 1, () => 0), 0);
});

test("buildShareUrl creates clean GitHub Pages compatible ?name= links and optional theme", () => {
  const out = buildShareUrl("Priya", "https://example.github.io/ny2027/index.html?old=1#top");
  assert.equal(out, "https://example.github.io/ny2027/index.html?name=Priya");
  const withDefault = buildShareUrl("Priya", "https://example.github.io/ny2027/", "2018");
  assert.equal(withDefault, "https://example.github.io/ny2027/?name=Priya");
  const withY2k = buildShareUrl("Priya", "https://example.github.io/ny2027/", "y2k");
  assert.equal(withY2k, "https://example.github.io/ny2027/?name=Priya&theme=y2k");
  const withEmo = buildShareUrl("Priya", "https://example.github.io/ny2027/", "emo");
  assert.equal(withEmo, "https://example.github.io/ny2027/?name=Priya&theme=emo");
  const cleared = buildShareUrl("", "https://example.github.io/ny2027/index.html?name=Priya");
  assert.equal(cleared, "https://example.github.io/ny2027/index.html");
  const htmlLike = buildShareUrl("<b>Zoe</b>", "https://example.github.io/ny2027/");
  assert.equal(htmlLike, "https://example.github.io/ny2027/?name=%3Cb%3EZoe%3C%2Fb%3E");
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

test("includes 6 parody ads all explicitly labeled 'parody ad' with close buttons and reduced-motion CSS", () => {
  const adMatches = html.match(/class="parody-ad\b/g) || [];
  assert.equal(adMatches.length, 6);
  const labelMatches = html.match(/>parody ad</gi) || [];
  assert.equal(labelMatches.length, 6);
  const closeMatches = html.match(/class="ad-close-btn"/g) || [];
  assert.equal(closeMatches.length, 6);
  assert.match(html, /Just kidding! Happy New Year 🎉/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /navigator\.share/);
  assert.match(html, /navigator\.clipboard/);
});

test("includes autoplay-safe 8-bit Web Audio music toggle, mute button, SFX, and README.md", () => {
  assert.match(html, /id="music-toggle-btn"/);
  assert.match(html, /id="mute-toggle-btn"/);
  assert.match(html, /window\.AudioContext\s*\|\|\s*window\.webkitAudioContext/);
  assert.match(html, /ctx\.resume\(\)/);
  assert.match(html, /let musicPlaying = false;/);
  assert.match(html, /playSfx\("ad"\)/);
  assert.match(html, /playSfx\("wish"\)/);
  assert.match(html, /playSfx\("click"\)/);
  assert.match(html, /playSfx\("close"\)/);

  const readmePath = path.resolve(process.cwd(), "README.md");
  const readme = fs.readFileSync(readmePath, "utf8");
  assert.match(readme, /Happy New Year 2027/);
  assert.match(readme, /GitHub Pages/);
  assert.match(readme, /Y2K Cyber/);
  assert.match(readme, /MySpace Emo/);
});
