# Quran Class portal

The web portal for Quran Class. It has three parts:

- the public site: home, Find an Ustad, Ustad profiles, Become an Ustad and the legal pages;
- the signed-in homes for students, parents, Ustads and Ustad applicants;
- the staff admin.

It is fully bilingual, English (LTR) and Urdu (RTL).

- Product requirements: the PRD v1.0 (`Quran_Learning_Platform_PRD_With_Diagrams.pdf`) is authoritative.
- System architecture and API contract: `quranclass_backend/docs/ARCHITECTURE.md`.
- Design system and tokens: [docs/DESIGN.md](docs/DESIGN.md).
- English and Urdu: [docs/I18N.md](docs/I18N.md).

## Stack

| Area       | Choice                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Framework  | Next.js 16.5 (App Router, Cache Components, Partial Prefetching), React 19.3, TypeScript 5.9 (strict)   |
| Styling    | Tailwind CSS 4.3, with tokens in `src/app/globals.css` (PRD §30 palette, light and dark)                |
| Components | shadcn/ui (new-york) on `radix-ui` 1.8, themed by our tokens; `sonner` for toasts; `lucide-react` icons |
| i18n       | `next-intl` 4.16, with `/en` and `/ur` routes and messages in `messages/`                               |
| Auth       | Auth.js (`next-auth` 4.24) with Keycloak (PKCE); roles from the API                                     |
| Motion     | GSAP, on public pages only, loaded lazily; CSS elsewhere                                                |
| Validation | zod (server actions, env)                                                                               |

## Run it

Requirements: Node 22 or later, pnpm, and the backend stack running (Keycloak on port 8180, API on port 4000).

```bash
cp .env.example .env.local
# set NEXTAUTH_SECRET: openssl rand -base64 32
pnpm install
pnpm dev            # http://localhost:3300 (redirects to /en)
```

| Script              | What it does                                          |
| ------------------- | ----------------------------------------------------- |
| `pnpm dev`          | Development server on port 3300                       |
| `pnpm build`        | Production build                                      |
| `pnpm start`        | Production server on port 3300                        |
| `pnpm lint`         | ESLint                                                |
| `pnpm typecheck`    | Generates route types, then runs `tsc`                |
| `pnpm format`       | Prettier (with Tailwind class sorting)                |
| `pnpm format:check` | Prettier check, for CI                                |
| `pnpm test`         | Unit tests (Vitest, `src/**/*.test.ts`)               |
| `pnpm test:e2e`     | Browser tests (Playwright, `e2e/`); see e2e/README.md |

## Environment

See [.env.example](.env.example). All variables are server-side only and are validated on first use (`src/lib/env.ts`). `API_BASE_URL` includes the version prefix (`http://localhost:4000/api/v1`).

## Routes

Every page sits under a locale: `/en/...` or `/ur/...`.

| Path                                                            | Who                      | Notes                                                                                                                  |
| --------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `/`                                                             | everyone                 | Home (PRD §4)                                                                                                          |
| `/ustads`                                                       | everyone                 | Find an Ustad: GET-form filters (`q`, `specialization`, `gender`, `language`, `rank`, `maxFee`, `trial`), cursor pages |
| `/ustads/[id]`                                                  | everyone                 | Ustad profile; unknown IDs show the 404                                                                                |
| `/become-an-ustad`                                              | everyone                 | Teacher landing; the CTA goes to registration, then onboarding with "Ustad applicant" chosen                           |
| `/legal/[slug]`                                                 | everyone                 | Policy pages (text pending from the CMS)                                                                               |
| `/signin`                                                       | signed out               | Hands off to Keycloak in the visitor's language (`ui_locales`); `?register=1` opens registration                       |
| `/onboarding`                                                   | signed in, not onboarded | Phone OTP, account type, profile, learning (students), agreements                                                      |
| `/dashboard`                                                    | signed in                | Redirects to the user's home                                                                                           |
| `/app/student`, `/app/parent`, `/app/ustad`, `/app/application` | customers                | Area homes. Parents can add children                                                                                   |
| `/admin`, `/admin/[section]`, `/admin/monitoring`               | any staff role           | The sidebar is filtered by permission                                                                                  |

## How it fits together

```
src/
  proxy.ts                 locale routing (next-intl) + optimistic sign-in redirect
  i18n/                    routing, request config, locale-aware navigation
  app/
    [locale]/
      layout.tsx           root layout: <html lang dir>, fonts, theme script, intl provider
      (public)/            home, ustads, become-an-ustad, legal, localized 404
      (auth)/              signin, onboarding (+ server actions)
      app/                 customer areas (+ parent server action)
      admin/               staff areas
      dashboard/route.ts   307 to the user's home
    global-not-found.tsx   404 outside any locale
    api/auth/[...nextauth] Auth.js route handler
    actions/               sign-out
  lib/
    api/                   server-only API client, contract types, problem errors
    auth/                  roles, permissions, viewer (GET /me), session, Keycloak
  components/              ui (shadcn), site, marketing, ustad, onboarding, app, brand, theme
messages/                  en.json, ur.json
```

### Authentication and roles

- Sign-in uses the Keycloak confidential client `quranclass-portal` with PKCE. The session is an encrypted cookie holding the Keycloak tokens. Tokens never reach the browser.
- **Roles and permissions come from `GET /api/v1/me`**, not from the token (PRD §3, §26). `getViewer()` and `requireArea()` in `src/lib/auth/viewer.ts` load the viewer once per request.
- If the API answers 401, the user goes to `/signin?error=SessionRejected`, which waits for a click. A misconfigured API therefore cannot cause a redirect loop.
- The proxy only checks that a session cookie exists. Each page enforces its area on the server.
- Roles: `student`, `parent`, `ustad`, plus the staff roles `moderator`, `finance_manager`, `teacher_interviewer`, `support_agent`, `academic_supervisor`, `content_manager` and `super_admin`.
  - Any staff role opens `/admin`. The sections shown depend on the permissions in `/me`; `super_admin` holds all of them.
  - An onboarded `USTAD_APPLICANT` without the `ustad` role lands on `/app/application`.
- Access tokens are refreshed in the Auth.js `jwt` callback. `SessionKeeper` polls the session every 4 minutes in the signed-in areas.
- Sign-out clears the cookie and ends the Keycloak SSO session.

### Translations in the browser

Server Components read the whole message catalogue. Client Components get only what their area sends: `src/i18n/client-namespaces.ts` lists the namespaces for `root`, `app`, `ustad`, `admin` and `classroom`, and each area's layout sends its set through `AreaIntl`. Do not nest another `NextIntlClientProvider` inside an area: it replaces the area's messages instead of adding to them. When a Client Component starts using a new namespace, add it to its area. `src/i18n/client-namespaces.test.ts` follows every page's imports and fails if you forget.

Server Components also cannot pass functions to Client Components. `src/app/client-props.test.ts` catches inline functions passed that way.

### API errors

The API returns RFC 9457 problem+json with a stable `code`. Server Actions return `{ ok: false, error: { code, detail } }`. The client shows the translation under `problems.<code>`, or the API's `detail` if there is none. Public pages catch API failures and show a designed error state. Pages never crash when the API is down.

### Rendering

Cache Components is on. Anything that reads the session, URL search params or the API sits behind `<Suspense>`, so each page ships a static shell first. That shell covers the header, footer, page headings and filters' frame, and the API data streams in. Server code that catches fetch errors calls `unstable_rethrow` first, so Next.js's own control-flow errors pass through.

Note: when `notFound()` runs inside a streamed boundary (unknown Ustad ID), the response status is already 200. The 404 UI renders with `noindex`, which is Next.js's documented behaviour for streaming.
