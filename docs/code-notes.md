# Why the code is the way it is

There are no comments in the code. The reasons are here.

## Session (`server/utils/session.ts`)

- Laravel's token is sealed in an `HttpOnly` cookie. No page or answer ever contains it.
- The session has three steps: `setup` (turn the protection on), `code` (enter a code) and `done`.
- `accountToken()` gives the token only to a session that is `done`. A sign-in route must ask for `'signing-in'` by name. A new route that forgets this gets a refusal, not access. Laravel refuses it as well.
- The time limit counts from the password. Entering a code does not extend it.
- The cookies have their own names, because `localhost` shares cookies between ports. With the client app's device id, signing in to one app would sign you out of the other.

## Sign-in (`server/api/auth/login.post.ts`)

- If anything fails after Laravel gave a token, the token is revoked at once and no cookie is set.
- Laravel also asks for a confirmed email address before the second step.

## Requests to Laravel (`server/utils/laravel.ts`, `upstream.ts`)

- A 401, a suspended account, or a second step that is missing on Laravel's side ends the session.
- Log lines hold the method, the path, the status and the time. Never a header, a token or a query string.

## Visitor (`server/middleware/visitor.ts`)

Laravel limits requests by IP address and device, so it must see the visitor's, not this server's. `X-Forwarded-For` is believed only with `NUXT_TRUST_PROXY`, and only its last entry, which our proxy wrote.

## Other sites (`server/utils/csrf.ts`)

Every request that changes something must come from this site and be JSON.

## Recovery codes (`app/pages/connexion/activer.vue`)

They are shown once. Leaving or reloading the page asks for confirmation first.

## Code shared with the client app

Copied from `drim-home-fo`, then adapted: `server/utils/{laravel,upstream,visitor,csrf,session,device-name}.ts`, `server/middleware/{visitor,csrf}.ts`, the inputs, the buttons, `main.css`. **A security fix in one app must be made in the other.**
