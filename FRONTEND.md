# Frontend guidelines — CompanyTwin operations room

**Product name and hero copy** live in `branding.py`, injected into `templates/index.html` by `render_index()` in `app.py` (`{{PRODUCT_NAME}}`, `{{PAGE_TITLE}}`, …). Change user-facing strings in `branding.py`, not the template.

Use this document for every UI change so the product stays **cohesive**, **human**, and **polished** — a calm operations tool, not generic "AI startup" chrome (no purple gradients, glow blobs, or sparkle motifs). The user-facing surface shows **agents doing work** — never tool names, endpoints, call IDs, HMAC signatures, budgets, or raw JSON. Any technical detail lives behind a "Technical details" disclosure or an agent/record dialog.

Official typeface: **Century Gothic**, with **[Poppins](https://fonts.google.com/specimen/Poppins)** (Google Fonts) as the web-safe fallback. Monospace labels use **JetBrains Mono**.

---

## Design intent

| Principle | What it means |
| --- | --- |
| Editorial calm | A refined, warm operations room: deep charcoal base, ink text, one copper accent. |
| Restraint | One accent color, soft borders, depth only where it helps (card elevation, a subtle sheen). |
| Clarity | Obvious hierarchy, comfortable reading width, generous line height; state shown by color + label. |
| Craft | One radius family; buttons, inputs, and chips share height logic; a restrained gloss on primary actions. |
| Agents, not plumbing | Specialists are the subject. Hide function calls, raw payloads, and infrastructure. |

---

## Files

The operations room is a single-page app served at `/`. All of it lives under `static/ops/`.

| File | Responsibility |
| --- | --- |
| `static/ops/room.css` | **Single source of truth** for tokens, layout, and every component. Loads the webfonts via `@import`. |
| `static/ops/room.js` | The SPA: hash-routed views, SSE streaming, all behavior (IIFE). |
| `static/ops/council.js` | 3D **agent council** (WebGL via three.js) — avatars that work and talk. |
| `static/ops/signalflow.js` | 3D **signal flow** scene on the Live signals page. |
| `static/ops/council.css` | Overlay chrome for the 3D scenes (labels, speech bubbles, mount frames). |
| `templates/index.html` | App shell (rail, topbar, `#main`); loads three.js (CDN) → `council.js` → `signalflow.js` → `room.js`. |
| `branding.py` | Product copy injected into the template. |
| `app.py` | `render_index()` + mounts `/static`. |

> `static/css/main.css` and `static/js/{chat,theme}.js` belong to the legacy `/dev` console, **not** the product UI. Don't edit them for operations-room work.

**Views** (rail nav, hash-routed in `room.js`): Operations room (`#room`), Live signals (`#signals`), Company records (`#data`), Connected systems (`#integrations`).

---

## Color tokens

Always use the CSS variables defined on `:root` in `room.css`. Never hard-code hex in HTML or inline styles — the 3D scenes read these same variables, so a token change restyles the whole app (2D and 3D) in both themes.

Current palette is **Copper+** (warm, higher-contrast). Dark is the default.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#111210` | `#f3eee3` | Page background |
| `--rail` | `#181913` | `#eae3d5` | Sidebar |
| `--surface` | `#1c1e18` | `#fffefa` | Cards / panels |
| `--surface2` | `#26291f` | `#ece5d6` | Raised chips, avatars, inset surfaces |
| `--line` | `#3c4034` | `#d8cfbe` | Default hairline border |
| `--line2` | `#545847` | `#c0b6a3` | Emphasized border / hover |
| `--ink` | `#f6f4ec` | `#201f17` | Primary text |
| `--mute` | `#b6b6a7` | `#5e5d51` | Secondary text, labels |
| `--soft` | `#8a8c7e` | `#86857a` | Hints, idle state |
| `--accent` | `#e8b36a` | `#9a6a2e` | Primary actions, links, "working" state (copper/gold) |
| `--accent2` | `#cf9654` | `#b5823f` | Button hover / gradient stop |
| `--accent-ink` | `#1a1710` | `#fffdf7` | Text on accent fills |
| `--green` | `#8ccf8f` | `#3f6a48` | Done / success |
| `--red` | `#e98d84` | `#9e4a46` | Error / "pushing back" |
| `--amber` | `#e6b86a` | `#8a5d1e` | "Revised" |
| `--grid` | `#2a2d23` | `#e5ded0` | Dotted grid / 3D floor |
| `--shadow` | `0 12px 36px #0005` | lighter | Card elevation |
| `--radius` | `10px` | — | Corner radius family |

Agent/pipeline state colors are consistent everywhere (2D nodes, 3D avatars, chips): **accent = working**, **green = done**, **red = pushing back/error**, **amber = revised**, **soft = ready**.

**Do not use:** violet/indigo gradients, cyan-on-black, glassmorphism blur stacks, or multicolor gradients.

### Theme

- Dark is the default (`<html data-theme="dark">` in the template). Light is `html[data-theme=light]` in `room.css`.
- Toggle: the `#theme` button in the rail. State persists in `localStorage` key **`companytwin-room-theme`** (`"light"` / `"dark"`).
- `setTheme()` also calls `Council.refreshTheme()` and `SignalFlow.refreshTheme()` so the 3D scenes re-read the tokens.
- New colors → add to **both** the `:root` (dark) block and the `html[data-theme=light]` block.

---

## Typography

Loaded via `@import` at the top of `room.css`: Poppins (fallback) + JetBrains Mono. Century Gothic is a system font (no webfont) and is used where installed.

- `--font` → `'Century Gothic', 'Poppins', 'Segoe UI', Arial, sans-serif` — all UI text and headings.
- `--mono` → `'JetBrains Mono', 'SFMono-Regular', Consolas, monospace` — kickers, labels, metadata, numeric tables (`.mono`, `.label`).

| Role | Weight | Size | Notes |
| --- | --- | --- | --- |
| Display / `h1` | 500 | `36px`, `-1.6px` tracking | Page hero |
| Section title / `h2` | 500 | `19px` | Panel headers |
| Body | 400 | `13px`, 1.5 | Default |
| UI label / kicker | — | `10–11px` mono | `--mute` / `--soft` |

Use **sentence case** everywhere (buttons, headings, nav). Load weights 400/500/600 only.

---

## 3D scenes (three.js)

Two persistent WebGL scenes, driven imperatively from live SSE events so they survive `room.js` re-renders:

- **Agent council** (`council.js`, `window.Council`) — avatar characters in a ring around the company core; used in the Operations room for both Q&A (hub flow: Dispatch → specialists → Synthesis) and recovery (chain flow: Impact → Resource → Finance → Planner → Verifier, with the Verifier→Planner pushback). Glowing packets show handoffs; distilled speech bubbles show each agent's line (full reasoning via clicking the agent).
- **Signal flow** (`signalflow.js`, `window.SignalFlow`) — external system → security gate → company twin on the Live signals page; reacts to verify (green pass) / tamper (red block).

Rules:
- Both read theme tokens via `getComputedStyle` — never hard-code colors; expose a `refreshTheme()` and call it from `setTheme()`.
- Both must **no-op to a 2D fallback** when WebGL is unavailable or `prefers-reduced-motion` is set (`available` flag); `room.js` then renders the 2D constellation / pipeline instead.
- Keep avatars and faces identical to the 2D `avatar()` SVGs so the two modes match.

---

## Spacing, radius, motion

- Spacing: multiples of **4px** (`4, 8, 12, 16, 24, 32`).
- Radius: one family via `--radius` (`10px`); cards/avatars may use `12–16px`.
- Depth: card elevation via `--shadow`; a **subtle** sheen on primary buttons, avatars, and marks (restrained gradients — never neon).
- Transitions: `150–200ms` on `color`, `background`, `border-color`, `box-shadow`, `opacity`. Respect `prefers-reduced-motion: reduce` (global rule in `room.css` disables animation/transition).

---

## Accessibility

- Body text ≥ **4.5:1**, large text ≥ **3:1** in both themes.
- Visible focus styles on all interactive elements (never `outline: none` without a replacement).
- Associate `<label>`/`aria-label` with inputs; `role="log"`/`aria-live` on the activity feed.
- The 3D scenes are decorative progress views — the same information is always available in the text activity feed and dialogs.

---

## Copy tone

- Short, confident, human sentences; sentence case.
- Avoid: "Powered by AI", "Unlock insights", "Supercharge", rocket/sparkle emoji, and exposing function/tool names.
- Prefer plain verbs (`Send`, `Approve plan`, `Try again`) and agent-centric phrasing (`Looking into it…`, `Pushing back`).

---

## Pre-ship checklist

- [ ] Only token variables from `room.css` — no hard-coded hex (2D or 3D).
- [ ] Webfonts load; Century Gothic → Poppins fallback renders cleanly.
- [ ] Light and dark both readable; toggle works and persists (`companytwin-room-theme`).
- [ ] 3D scenes track the theme and fall back to 2D under reduced motion / no WebGL.
- [ ] No backend internals visible (tool names, endpoints, raw JSON, budgets).
- [ ] Focus states visible; works at 375px and 1280px width.
