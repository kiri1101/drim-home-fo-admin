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

- When we ask for a file, an error answer also arrives as bytes. `readable()` decodes it, otherwise a suspended account would not end the session there.

## Identity documents (`server/api/verifications/`, `IdentityDocument.vue`)

- The request id must be a UUID (`server/utils/route-id.ts`, used by every route with an id) and the file name one of three. Both end up in the path we ask Laravel for.
- The file type comes from the first bytes, never from what the person or Laravel says. Only JPEG, PNG and PDF are passed on, so a web page disguised as a photo can't run here.
- The browser asks for each document once and shows the same copy small and enlarged. Laravel logs every opening, so one visit gives one line for each document.
- The copies are blob addresses, released when the page closes. That is why the content security policy allows `blob:` for images and frames.
- A picture counts as seen when it has loaded. A browser never tells the page that a PDF failed to open, so for a PDF the admin ticks "J’ai pu lire ce document". A browser that can't show a PDF in a page gets a link. "Approuver" waits for all of them.
- That gate helps the person who checks. It is not a security rule: Laravel doesn't know what was displayed.

## Decisions (`review.post.ts`, `app/pages/identites/[id].vue`)

- Only `approve` and `reject` are passed on. Approving never sends a reason, even if one was typed.
- `VERIFICATION_NOT_PENDING` means a colleague was faster: the page reloads and says who. `DOCUMENT_ALREADY_USED` leaves only the refusal.
- The number of tries and the waiting time come from Laravel's settings, which the superadmin can change. If one is missing we answer with an error, because a wrong last-try warning would be worse.
- After too many requests only the decision button waits. The dialog can still be closed.

## List (`useQueue.ts`)

- The menu count and the first page share one request.
- Nuxt keeps the answer while the menu is on screen, so the list asks again each time you come back to it.

## Promotions (`server/api/promotions/`, `server/api/offers/`, `app/pages/promotions/`)

- Laravel holds every rule: who is in a group, the reminders, what comes down. The screens show its numbers and dates, and never calculate them again.
- Each route passes on a fixed list of fields. An automatic offer can only be switched on or off here: its length and its plan are not passed on.
- "Certains agents" with nothing chosen is refused. An empty group means every agent to Laravel, so a forgotten field would give the plan to everybody.
- After the first day only the last day can change. `PROMOTION_STARTED` and `PROMOTION_NOT_RUNNING` mean the promotion moved on since the page opened: the page reloads and says so.
- The numbers in the "Arrêter" dialog are asked again when it opens, because they change every day.
- An offer that is off and that we no longer use is not listed. One that is on is always listed, whatever its kind.
- Days are plain `YYYY-MM-DD` texts, compared as text. `dayOf()` turns a moment into the day in Douala, so an admin abroad sees the same dates as the agents.
- The promotion page and its form have different `useFetch` keys. With the same key, Nuxt shows the page the copy that the form had, and the old dates stay on screen after saving.
- `usePromotionPreview.ts` ignores an answer that arrives after a newer question.
- PrimeVue tells screen readers "none found" whenever the neighbourhood list is closed. `InputNeighbourhoods.vue` gives it that text only when a search found nothing.

## Visitor (`server/middleware/visitor.ts`)

Laravel limits requests by IP address and device, so it must see the visitor's, not this server's. `X-Forwarded-For` is believed only with `NUXT_TRUST_PROXY`, and only its last entry, which our proxy wrote.

## Other sites (`server/utils/csrf.ts`)

Every request that changes something must come from this site and be JSON.

## Recovery codes (`app/pages/connexion/activer.vue`)

They are shown once. Leaving or reloading the page asks for confirmation first.

## Code shared with the client app

Copied from `drim-home-fo`, then adapted: `server/utils/{laravel,upstream,visitor,csrf,session,device-name}.ts`, `server/middleware/{visitor,csrf}.ts`, the inputs, the buttons, `main.css`. **A security fix in one app must be made in the other.**
