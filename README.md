# Happy New Year 2027 Wish Maker

A fun, self-contained **Happy New Year 2027** wishing page built as a single `index.html` file with HTML, CSS, and vanilla JavaScript — no build step, no backend, no external dependencies, and ready for GitHub Pages.

## Highlights

- **Retro chaos meets a clean center** — cluttered edge badges, scrolling marquee, bouncing emojis, spinning stars, and a fake visitor counter framing a readable glassmorphism wish card.
- **3 switchable retro themes** — **2018 Cringe** (default), **Y2K Cyber**, and **MySpace Emo**, each with matching backgrounds, glitter text, parody ads, emojis, marquees, and firework colors.
- **6 harmless parody ads** — every ad is labeled `parody ad`, has a working close button, triggers *"Just kidding! Happy New Year 🎉"* when clicked, and never covers the name box or wish card on desktop or mobile.
- **48 original New Year quotes** — a heartfelt-and-cheesy mix that never repeats the same quote twice in a row.
- **60fps canvas fireworks & sparkles** — big celebration burst on submit, floating ambient sparkles, tap-to-spark bursts, mobile particle caps, and full `prefers-reduced-motion` support.
- **Retro 8-bit audio & SFX** — built-in Web Audio API chiptune loop (different tune per theme) and sound effects for clicks, quotes, wishes, sharing, and parody ads. Starts **Off** to respect browser autoplay rules and includes a persistent **Mute** button.
- **Instant shareable links** — uses the Web Share API with clipboard fallback, creates clean `?name=Priya` links (plus `&theme=...` for custom themes), limits names to 30 characters, and inserts names safely with `textContent`.

## Quick Start

1. Download or clone this repository.
2. Open `index.html` directly in any browser — no install or build required.

## Hosting on GitHub Pages

1. Push `index.html` to a GitHub repository.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** (`main` / `/ (root)`).
4. Save — your live site will be available at `https://<username>.github.io/<repo>/`.

## Shareable URL Parameters

| Parameter | Description | Example |
| --- | --- | --- |
| `name` | Opens directly to that person's wish (max 30 chars, safely rendered as plain text) | `?name=Priya` |
| `theme` | Loads a specific retro theme (`2018`, `y2k`, or `emo`) | `?name=Priya&theme=emo` |

## Privacy & Safety

- Zero analytics, cookies, external scripts, fonts, or network requests.
- Theme and mute preferences are stored locally in `localStorage`.
- All pop-up ads are fictional parody jokes with no real brands, links, system warnings, or data collection.

## License

MIT — customize, remix, and share freely for 2027.
