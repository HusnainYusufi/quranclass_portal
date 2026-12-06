# Quran Class Portal: Design System

Status: v2, 2026-12-06. Aligned to the PRD (`Quran_Learning_Platform_PRD_With_Diagrams.pdf`, v1.0), which is authoritative. §23 covers languages and fonts, §24 the stack, §30 UI/UX.
Craft standard: Awwwards-level on the public site. In the signed-in app and admin, usability wins every conflict with spectacle.
Code: tokens live in [`src/app/globals.css`](../src/app/globals.css); components in `src/components`.

## 1. Concept: "Bound Mushaf"

The portal takes its cues from a well-bound mushaf: a deep green cover, gilt edges, cream pages and dark ink. It should feel premium, calm and trustworthy to children, parents and elderly users (PRD §30). It should not feel like a software product.

- **Green** is the binding. It is used for primary actions, links, the active state and key numbers.
- **Gold** is the gilt edge. It is used for the double-rule frame, ornament, the star mark and small accents. It is never used for body text on paper.
- **Paper and ink** do most of the work. Pages are quiet, with plenty of space and a clear type hierarchy.
- **One signature moment.** On the home page, the word اقرأ ("Read", the first word revealed) is drawn once, stroke by stroke.

### What we avoid (PRD §30)

- Excessive gradients and glassmorphism. The header is a solid surface, with no blur.
- Generic AI layouts: identical card grids and the same rhythm in every section.
- Distracting animation, carousels and sticky hover effects on touch.
- "Islamic website" clichés: crescents, mosque silhouettes, stock photos.

### Respect for Quranic text

- Quranic text is set only in the Quran font (`font-quran`, `[data-quran]`), never in the UI font. It is always `dir="rtl"`.
- Quranic text is never translated by the UI, never re-shaped and never split into letters. It is not scrambled, distorted or animated playfully. At most it fades in.
- Quranic text never appears as decoration: not in patterns, footers, error pages or loading screens.
- The hero اقرأ is a single word drawn once and then left still. With reduced motion it renders finished.
- The girih pattern is pure geometry, never text.

## 2. Color (PRD §30 palette)

| PRD role   | Hex       | oklch               | Token     |
| ---------- | --------- | ------------------- | --------- |
| Primary    | `#174B36` | `0.372 0.066 163.1` | `--green` |
| Accent     | `#C7A35B` | `0.733 0.100 83.3`  | `--gold`  |
| Background | `#F7F8F5` | `0.978 0.004 121.6` | `--paper` |
| Text       | `#18221D` | `0.240 0.017 163.1` | `--ink-1` |

The PRD calls these "suggested" pending final branding. All shades derive from these four, so a rebrand changes only the raw tokens.

### Raw tokens (light, `:root` / `[data-theme='light']`)

| Token                        | Value                      | Use                                    |
| ---------------------------- | -------------------------- | -------------------------------------- |
| `--paper`                    | `oklch(0.978 0.004 121.6)` | page background                        |
| `--paper-raised`             | `oklch(0.993 0.002 121.6)` | cards, panels, popovers                |
| `--paper-sunken`             | `oklch(0.948 0.007 128)`   | wells, chips, alternating bands        |
| `--ink-1`                    | `oklch(0.24 0.017 163.1)`  | primary text                           |
| `--ink-2`                    | `oklch(0.43 0.014 160)`    | secondary text                         |
| `--ink-3`                    | `oklch(0.52 0.012 158)`    | tertiary text (still AA)               |
| `--ink-4`                    | `oklch(0.64 0.01 158)`     | non-text only: icons, input borders    |
| `--green`                    | `oklch(0.372 0.066 163.1)` | primary                                |
| `--green-strong`             | `oklch(0.31 0.058 163)`    | primary hover (button sweep)           |
| `--green-tint`               | `green / 8%`               | active nav, hover surfaces, chips      |
| `--on-green`                 | `= --paper`                | text on green                          |
| `--gold`                     | `oklch(0.733 0.1 83.3)`    | ornament, frame, fills under dark text |
| `--gold-tint`                | `gold / 16%`               | "Free trial" and "Expert" chips        |
| `--gold-ink`                 | `oklch(0.53 0.09 78)`      | gold when it must be text (eyebrows)   |
| `--rule`, `--rule-strong`    | `ink-1 / 9%`, `/ 17%`      | borders                                |
| `--ok`, `--warn`, `--danger` | sage, saffron, madder      | status                                 |

### Dark (`[data-theme='dark']`)

Dark mode is a requirement (PRD §30). It is a deep green-black, not a neutral grey. `--paper` is `oklch(0.17 0.016 160)` (`#09120D`). Ink is `0.955` / `0.80` / `0.68`. Green is lifted to `oklch(0.78 0.085 160)` so it reads on dark. Gold is `0.80`, and gold-ink equals gold. The full list is in `globals.css`.

- A script in `<head>` sets `data-theme` before first paint. It uses the saved choice (localStorage `theme`) or the system setting, and follows system changes while no choice is saved. The toggle offers Light, Dark and System.
- Any subtree can force a theme with `data-theme`. The live monitoring board is always dark. So is the "Become an Ustad" band on the home page.

### Contrast (WCAG 2.2, measured)

| Pair                         | Ratio        | Allowed for                 |
| ---------------------------- | ------------ | --------------------------- |
| ink-1 on paper               | 15.45        | all text                    |
| green on paper               | 8.97         | all text, buttons           |
| ink-2 on paper               | 7.54         | all text                    |
| ink-3 on paper               | 5.13         | all text                    |
| gold-ink on paper            | 5.01         | all text                    |
| on-green on green            | 8.97         | button labels               |
| gold on green                | 4.07         | large text only             |
| ink-4 on paper               | 3.14         | non-text only               |
| gold on paper                | 2.20         | decoration only, never text |
| dark: ink-1 / ink-3 on paper | 16.75 / 6.65 | all text                    |
| dark: green on paper         | 9.87         | all text                    |

### shadcn/ui semantic mapping

shadcn components use semantic names. `@theme inline` maps them to our tokens, so no component uses a raw palette class:

| shadcn                    | Ours                               |
| ------------------------- | ---------------------------------- |
| `background`/`foreground` | `paper` / `ink-1`                  |
| `card`, `popover`         | `paper-raised`                     |
| `primary`                 | `green` / `on-green`               |
| `secondary`, `muted`      | `paper-sunken`; muted text `ink-3` |
| `accent` (hover surface)  | `green-tint`                       |
| `destructive`             | `danger` / `on-danger`             |
| `border`, `input`, `ring` | `rule-strong`, `ink-4`, `green`    |

The default Tailwind palette is reset (`--color-*: initial`), so classes such as `bg-black` and `text-white` do not exist.

## 3. Typography (PRD §23)

| Role         | Family                                                                    | Notes                                                                                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| English UI   | **Inter** (variable, `wght` and `opsz` axes)                              | Optical sizing is automatic, so display sizes get the tighter display cut. Weight 600 for headlines (`headline`), 400 to 500 for text.                                                                                     |
| Urdu UI      | **Noto Nastaliq Urdu**                                                    | Applied to the whole UI under `html[lang='ur']`. Line height is about 2: body 2.1, headings 1.75 to 1.9. No letter spacing (it breaks joining) and no uppercase. Latin runs, such as names and emails, fall back to Inter. |
| Quranic text | **KFGQPC Uthmanic Script HAFS** (preferred), **Amiri Quran** (loaded now) | `font-quran`, `--text-quran`, line height 2.1, RTL.                                                                                                                                                                        |

Fonts load through `next/font/google` (self-hosted at build). Inter is preloaded. Nastaliq and Amiri Quran load on demand (`preload: false`). The hero اقرأ is an inline SVG, so the home page needs no Arabic font.

**Quran font licensing.** Amiri Quran is SIL OFL 1.1 and is safe to ship; it is the font loaded today. KFGQPC fonts come from the King Fahd Glorious Quran Printing Complex. Their terms allow free use but restrict modification and redistribution, and they are not on Google Fonts. Before shipping KFGQPC self-hosted, legal must review the licence, and a scholar must verify the rendering (PRD §23: "verified Quran-compatible Arabic font"). Until then `--font-quran` falls back to Amiri Quran.

### Scale (fluid, `@theme`)

| Token          | English                          | Urdu override             |
| -------------- | -------------------------------- | ------------------------- |
| `text-display` | 2.75 to 8.5rem, lh 0.95          | 2.25 to 5.25rem, lh 1.75  |
| `text-hero`    | 2.25 to 3.75rem, lh 1.02         | 1.875 to 3.25rem, lh 1.75 |
| `text-h1`      | 2.25 to 4.5rem, lh 1             | 1.875 to 3.5rem, lh 1.75  |
| `text-h2`      | 1.75 to 3rem, lh 1.08            | 1.5 to 2.375rem, lh 1.8   |
| `text-h3`      | 1.25 to 1.625rem, lh 1.2         | 1.125 to 1.375rem, lh 1.9 |
| `text-body-lg` | 1.125 to 1.3125rem, lh 1.5       | lh 2.1                    |
| `text-body`    | 1 to 1.0625rem, lh 1.55          | lh 2.1                    |
| `text-body-sm` | 0.875 to 0.9375rem, lh 1.5       | lh 2                      |
| `text-label`   | 0.6875 to 0.75rem, caps, tracked | 0.8125rem, no caps        |
| `text-quran`   | 1.75 to 2.5rem, lh 2.1           | same                      |

English headlines have negative tracking. The Urdu override sets tracking to 0. `tailwind-merge` knows these names (`src/lib/utils.ts`), so `text-body` is treated as a size and does not override a colour.

## 4. Space, shape, texture

- Spacing: `2xs` through `3xl` (fluid clamps) for `p-*`, `gap-*` and `m-*`. Numeric Tailwind spacing still works for fine control. Named `max-w-*` sizes are pinned to the container scale (`max-w-md` = 28rem).
- Radius: `xs` 4px, `sm` 6px, `md` 8px (inputs, buttons), `lg` 12px, `xl` 16px (cards, panels), `2xl` 24px.
- **The Frame**: a double gold rule (`frame` utility), used around the hero, the 404 panel and featured blocks. It is never used on every card.
- **Girih**: an eight-fold star-and-cross line pattern at 7 to 12% opacity, masked to fade out. It sits behind heroes and empty states.
- Elevation comes from `paper-raised` and a `rule` border. Shadows are rare (`shadow-md` on hover for cards).

## 5. Components

- **shadcn/ui (new-york) on the unified `radix-ui` package** is used in the app and admin areas: Button, Dialog, DropdownMenu, Select, Checkbox, Input, Label, Tabs, Table, Badge, Separator, Textarea and Sonner. The generated files were adjusted:
  - logical properties for RTL;
  - our tokens instead of raw colours;
  - inputs 44px high (WCAG 2.2 target size);
  - labels without `leading-none`, which clips Nastaliq.
- **Button**: variants `default` (green, with a 450ms fill sweep from the inline start; still under reduced motion), `outline`, `secondary`, `ghost`, `link` and `destructive`. The default size is at least 44px. `ButtonLink` is the locale-aware link version.
- **Public filters** use native GET forms (`NativeSelect`) so they work without JavaScript, and the URL holds the state.
- **Notice**: the designed empty and error state, with one sentence and one way forward.
- **Skeletons** for every streamed region. Toasts use Sonner.

## 6. Motion (PRD §30: reduced motion, no distraction)

- **GSAP** (with ScrollTrigger) runs on the public site only, loaded lazily, for one effect: sections rise 24px and fade once (`Reveal`, `[data-reveal]`). Elements already on screen are left alone.
- **CSS only:** the hero اقرأ draw (about 1.6s), the hero lines rising, the button sweep, 250ms hover transitions and skeleton breathing.
- **App and admin:** CSS transitions only.
- With `prefers-reduced-motion: reduce`, everything renders finished and nothing moves.

## 7. Layout by area

- **Public (PRD §4).** Header: nav, a language switch and Sign in. Home:
  1. the hero (Find an Ustad, Book a free trial);
  2. programs: Qaida, Nazra, Tajweed and Hifz;
  3. verified Ustads from the API;
  4. how it works: request, Ustad accepts, pay, finance verifies, classes;
  5. pricing: hourly, monthly, custom and the free trial;
  6. for parents, including the monitoring disclosure;
  7. testimonials (a placeholder until there are verified reviews);
  8. FAQs;
  9. the "Become an Ustad" band and a final call to action.
     The footer has Learn, Teach and Legal columns. Other pages: Find an Ustad (filters and an index of rows), the Ustad profile, Become an Ustad, and the legal pages.
- **App (student, parent, Ustad, applicant).** Desktop has a quiet sidebar. Mobile has a bottom bar within thumb reach. Dashboards are panels with designed empty states.
- **Admin.** The sidebar is filtered by permission (PRD §18, §26). On mobile, modules sit in one menu in the bottom bar. The live monitoring board is always dark.

## 8. Accessibility, RTL, performance

- Use logical properties everywhere (`ms-`, `pe-`, `start-`, `text-start`). Directional icons flip in RTL with `rtl:-scale-x-100`.
- There is a skip link on every page. Focus rings use `ring` (green). The current page is marked with `aria-current`. Every page has loading, empty and error states.
- User-entered text (names, bios) gets `dir="auto"`.
- Only the message namespaces that Client Components use are sent to the browser.

## 9. Done checklist (per page)

- [ ] Uses the PRD palette through tokens only. Gold is never body text on paper.
- [ ] Works in `/en` and `/ur` (RTL, Nastaliq line heights, no clipped glyphs).
- [ ] Light and dark both checked.
- [ ] Keyboard, screen reader and contrast checked. Targets are at least 44px.
- [ ] Loading, empty and error states designed. Degrades when the API is down.
- [ ] Reduced motion leaves nothing moving.
- [ ] Quranic text rules respected.
