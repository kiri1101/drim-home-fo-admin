# Admin app, first part: sign-in and identity checks

**Status:** approved 2026-12-25, being built.
**Design:** Figma file "DrymHome – Admin app mockups", source in `design/mockups/`. The identity screens were approved on 2026-12-25. The six screens of the second sign-in step were approved the same day.
**Decided 2026-12-25 by the owner:** the second sign-in step (2FA) is part of this work, not a later one.

## Goal

An administrator signs in with a password and a code from their phone, sees who is waiting, compares the documents with the account, and approves or rejects. After this, a real agent can publish without anyone calling the API by hand.

**Not in this part:** reports, disputed visits (drim-home#292), reviews, users, plans, settings, audit log. The menu shows only "Identités" until another section exists.

## How it works

The browser talks only to this app's server. That server talks to Laravel, as in the client app.

| Piece | Choice | Why |
|---|---|---|
| Sign-in | Laravel's token stays in a sealed, HttpOnly cookie, `__Host-drym_admin_session` | Page scripts can never read the token. The separate name stops the two apps overwriting each other's session on `localhost`. |
| Second step | A 6-digit code from an authenticator app, at every sign-in, required for every admin | An emailed code is only as safe as the mailbox. It works without a network on the phone. |
| Session length | 8 hours, set by `NUXT_SESSION_HOURS` | The client's 30 days is too long for an account that opens identity documents. |
| Who may enter | Role `admin` or `superadmin`, checked when signing in; Laravel checks again on every call | A person without the role gets their new token revoked at once, and no cookie. |
| Documents | Sent through this app's server, never stored or cached | Laravel keeps the files private. Only JPG, PNG and PDF pass, recognised from the file's own bytes, with `nosniff`. |
| PDF documents | Shown in a frame on the page | No download needed, so fewer copies of identity documents on people's computers. |
| Approve | Disabled until every document has loaded | Approved in the mockups. |
| Search engines | `noindex` on every page | It is an internal tool. |

**Code shared with the client:** I copy the needed server files and style tokens, then adapt them. A shared package would avoid the copies, but it needs its own repository and releases, which is too much for two apps today. The cost is that a security fix in one app must also be made in the other. Both `CLAUDE.md` files will say so.

## Packages

The same as the client, at the same versions, with nothing new to the project: `primevue` 4.5.5 and `primeicons` 7.0.0 (both exact, the last free versions), `nuxt-security`, `tailwindcss`, and the test tools `vitest`, `@nuxt/test-utils`, `@vue/test-utils`, `happy-dom`, `@playwright/test`, `typescript` 6.0, `vue-tsc`. `maplibre-gl` is left out.

**Two new packages in the backend, for the second step:** `pragmarx/google2fa` 9 (checks the codes, MIT) and `bacon/bacon-qr-code` 3 (draws the QR code, BSD). Laravel's own package, Fortify, is not used because its sign-in is built on browser sessions and this API uses tokens. Passkeys are stronger still, but they are harder to recover when a device is lost, and can be added later.

## Steps

### 1. Backend: log each time a document is opened (drim-home#294)

One pull request in `drim-home`. A new `VerificationAction::VIEWED`, written before the file is sent, with the admin, which file, and the IP address. The column is plain text, so there is no migration.
**Tests:** each of the three routes writes one line; a refused person writes none; a missing back page writes none.

### 2. Backend: the second sign-in step (drim-home#295)

One pull request in `drim-home`, plus a small one in the client app.

**How it works**

1. `POST /auth/login` does not change. An admin's new token opens no admin route yet.
2. First time: `POST /auth/two-factor` returns the QR code and the key; `POST /auth/two-factor/confirm` with a correct code turns the protection on and returns eight recovery codes, once.
3. After that: `POST /auth/two-factor/challenge` with a code, or a recovery code, marks **this token** as confirmed.
4. A new check on **every** `/admin` route refuses a token that is not confirmed, with the code `TWO_FACTOR_REQUIRED` or `TWO_FACTOR_SETUP_REQUIRED`. A stolen password is therefore useless against the API too, not only in this app.

**Safety details**

- The key is stored encrypted, and the recovery codes as hashes. Neither is ever logged.
- A code works once, even inside its 30 seconds. A recovery code works once.
- Five tries a minute per account, set in `config/throttle.php`.
- The admin gets an email when the protection is turned on or reset, or when a recovery code is used.
- Resetting the password does not turn the protection off.
- **Lost phone and lost codes:** the superadmin resets another admin through `POST /admin/users/{user}/two-factor/reset`, which also signs that admin out everywhere. The superadmin's own account is reset only on the server, with `php artisan two-factor:reset <email>`. Resets are written to the audit log. The reset has no screen yet.

**What else changes**

- One migration: the key, the recovery codes and the date it was turned on for users, and a "confirmed" date on tokens.
- About 24 backend test files call admin routes. They will use one shared helper that signs in with the second step done. No assertion is weakened.
- The client app's browser tests approve an agent through the API (`test/browser/admin.ts`). They must complete the second step too, or the client's CI fails. Both branches get the same name so that CI tests them together, and the two are merged one after the other.

**Tests:** a confirmed token enters and an unconfirmed one is refused, on every admin route, by reading the route list; wrong, expired and reused codes; a used recovery code; too many tries; one admin's code on another admin's token; a second sign-in needs its own code; the reset; keys and codes absent from every answer and log.

**Known limit:** until an admin has turned the protection on, someone with that admin's password could turn it on first. The email warns the admin, and the superadmin can reset it. So each new admin should turn it on the day the account is created.

### 3. Admin app: foundation

- Packages, tokens, fonts, security headers, and the page frame with side menu and phone menu.
- Rewrite `CLAUDE.md`: today it describes blue and teal colours and a logo, which are not the approved design.
- A production server refuses to start without `NUXT_SESSION_PASSWORD` and `NUXT_SITE_ORIGIN`.
- The app runs on port 3001, so both apps can run together.

### 4. Admin app: sign-in

- `server/api/auth/login.post.ts`, `logout.post.ts`, `account.get.ts`, `server/utils/{laravel,session,csrf}.ts`, `app/pages/connexion.vue`, plus the pages to turn on the second step, save the recovery codes and enter a code.
- Until the code is accepted, the session opens only those pages.
- **Tests:** an admin and a superadmin enter; an agent and a renter are refused, get no cookie, and their token no longer works in Laravel; a wrong password; too many tries; the token never appears in a page or an answer; a request from another site is refused; the session ends after its set time; without a code, no other page or server route answers.

### 5. Admin app: list and documents

- `server/api/verifications/index.get.ts`, `[id]/index.get.ts`, `[id]/[file].get.ts` (`recto`, `verso` or `photo`), and the pages `/` and `/identites/[id]`.
- **Tests:** a signed-out person gets no document; a file of another type is refused; answers carry `no-store`; "Approuver" stays disabled when a document fails.

### 6. Admin app: decisions

- `server/api/verifications/[id]/review.post.ts`, and the approve and reject dialogs.
- The four ready-made reasons fill in the message, which stays editable. The message is required, 1,000 characters at most.
- **Tests:** approve; reject with the exact message received by email; a colleague decided first; document already used on another account; last attempt.

### 7. Whole journey and review

- One browser test against the real backend: the admin turns on the second step and signs in with a code, an agent sends documents, the admin approves, the agent can publish.
- Layout checks at 375, 640, 768, 1024, 1280 and 1536 px, with keyboard use, contrast and touch sizes.
- Review by a separate agent before the merge, because this is sign-in and customer data.

| Pull request | Repository | Steps |
|---|---|---|
| 1 | backend | 1 |
| 2, with its small partner in the client app | backend, client | 2 |
| 3 | admin | 3 and 4 |
| 4 | admin | 5 to 7 |

Each merge waits for the owner's yes. Pull request 2 also gets a separate reviewer, because it changes sign-in.

## Risks

- **No automatic checks on GitHub for now.** This repository is private, and GitHub refuses to run jobs for private repositories on this account until billing is fixed. Every check runs on this PC before each merge, and the pull request says so. The workflow file is still written, ready to switch on.
- **PDFs in a frame** depend on the browser's own viewer. If a phone can't show one, the page offers "Ouvrir le document" instead. I will check this first in step 5.
- **Rejection emails are in English** around the French message (`IdentityRejectedNotification`). This part does not change that.
