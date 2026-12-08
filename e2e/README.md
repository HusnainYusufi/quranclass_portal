# Browser smoke tests

Playwright opens every portal page that needs no URL parameter, in English and Urdu, as the role that owns it. The list is read from `src/app/[locale]` each run, so new pages are covered without editing the suite.

Each page must:

- answer below HTTP 500 and not send the user to sign-in
- set `lang` and `dir` (`rtl` for Urdu)
- show neither the error page nor a "couldn't load" notice (English)
- log no CSP violation, React hydration error, missing translation or uncaught exception

The suite also checks that signed-out visitors and a student are kept out of `/app` and `/admin`, and runs axe (WCAG 2.1 AA, serious and critical only) on the main public pages.

## Running it

You need the backend stack from `quranclass_backend` (Postgres, Keycloak, LiveKit, the API) with its seeded test accounts, and system Chrome.

```sh
# Backend, in quranclass_backend. A higher limit, because one account opens ~150 pages a minute.
RATE_LIMIT_PER_MINUTE=2000 node dist/main.js

# Portal, in this repo. .env.local needs PUBLIC_API_ORIGIN, PUBLIC_STORAGE_ORIGIN and
# PUBLIC_MEDIA_ORIGIN, or the CSP blocks Ustad photos in a production build.
pnpm build && pnpm start

pnpm test:e2e
```

`e2e/global-setup.ts` signs in once per role through Keycloak and saves the cookies in `e2e/.auth/` (git-ignored). Staff must use a one-time code, so for the superadmin it deletes the code setup through the Keycloak admin API (`admin`/`admin` on the dev realm), enrols a new one and computes the codes itself. Never point it at a shared or production realm.

Environment overrides: `E2E_BASE_URL`, `E2E_KEYCLOAK_URL`, `E2E_KEYCLOAK_REALM`, `E2E_KEYCLOAK_ADMIN`, `E2E_KEYCLOAK_ADMIN_PASSWORD`, `E2E_<ROLE>_EMAIL`, `E2E_<ROLE>_PASSWORD` and `E2E_CHANNEL` (`chromium` to use Playwright's own browser).

The HTML report is written to `playwright-report/`, and traces of failed tests to `test-results/`.
