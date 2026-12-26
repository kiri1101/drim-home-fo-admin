# DrymHome admin app

The internal tool of the DrymHome team. It covers sign-in with a code, identity checks and promotions.

## Run it

Start the backend first (`docker compose up -d` in `drim-home`), then:

```bash
npm install
npm run dev
```

It opens on `http://localhost:3001`, so it can run beside the client app.

To become the superadmin of a local database, sign up in the client app, confirm the email address, then run in `drim-home`:

```bash
docker compose exec app php artisan superadmin:designate you@example.test
```

## Settings

The server reads them when it starts.

| Variable | Default | Meaning |
|---|---|---|
| `NUXT_API_BASE` | `http://localhost:8000` | Where this server reaches Laravel |
| `NUXT_API_TIMEOUT_MS` | `8000` | How long it waits for Laravel |
| `NUXT_TRUST_PROXY` | `false` | `true` only behind one reverse proxy that we run |
| `NUXT_SESSION_PASSWORD` | none | Seals the session cookie, 32 characters or more. Production refuses to start without it. |
| `NUXT_SESSION_HOURS` | `8` | How long a sign-in lasts, 24 at most |
| `NUXT_SITE_ORIGIN` | `http://localhost:3001` | This site's own address. Production refuses the default. |
| `NUXT_PUBLIC_LATE_AFTER_DAYS` | `2` | After how many days a waiting request shows in the warning colour |

Keep `NUXT_SESSION_HOURS` no longer than the backend's `TWO_FACTOR_CONFIRMED_MINUTES`. Otherwise Laravel ends the session first.

## Tests

They run against the live backend and Mailpit.

```bash
npm run typecheck
npm run test:unit
npm run test:api
npm run build && npm run test:browser
```

- `test:api` and `test:browser` each make a throwaway account superadmin, then take the role away. The backend allows one superadmin, so run them one after the other, and not beside the client app's browser tests.
- `BACKEND_DIR` (default `../drim-home`) and `BACKEND_ARTISAN` (default `docker compose exec -T app php artisan`) say how to reach Artisan. `LARAVEL_URL` says where the API is.
- The promotion tests use a neighbourhood without any agent, so nobody receives their promotions, and they delete what they made (`test/promotions.ts`).
- `SHOTS=<folder> npm run test:browser` also saves a picture of each screen.
- The browser tests need the full Chromium, because the small headless one can't show a PDF: `npx playwright install chromium`. To use a Chrome you already have, give its path in `CHROMIUM_PATH`.
