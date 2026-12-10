# SEC-1 Integration Verification

**Date:** 2026-12-10
**Finding:** Content-review writes could be made without authentication, and the reviewer identity was taken from the request body.
**Local status:** **IMPLEMENTED + TESTED** in the worktree.
**Commit status:** **NOT COMMITTED.**
**Production status:** **OPEN / NOT FIXED** by code inspection. No exploit was attempted.

---

## 1. Vulnerable code (HEAD `c14cdc6` and `origin/main` `321ff6f`)

Both commits contain the same pattern in `server/content-routes.ts`:

```ts
const authenticateToken =
  options?.requireAuth ??
  ((_req, _res, next) => next());          // no-op: accepts every request

app.post("/api/content/reviews", authenticateToken, async (req, res) => {
  const body = req.body as { reviewerId?: number };
  const reviewData = insertContentReviewSchema.parse({
    ...req.body,
    reviewerId: body.reviewerId ?? null,   // attacker-controlled identity
  });
```

`server/create-public-content-app.ts` at those commits registers the routes without an auth option:

```ts
registerContentRoutes(app);   // uses the no-op fallback
```

Consequences by inspection:

1. `POST /api/content/reviews` does not require a bearer token.
2. A caller can supply any `reviewerId`.
3. The same public content app is used by the Vercel `api/public.ts` function, which serves `/api/content/*`.

No write request was sent to Production during this audit. The finding is based on source inspection and is therefore reported as **OPEN by inspection**, not as an exercised exploit.

---

## 2. Fix in the worktree (uncommitted)

### 2.1 Fail-closed default

```ts
const authenticateToken =
  options?.requireAuth ??
  ((_req, _res, _next) => {
    // Fail-closed: a route registry without explicit auth must never
    // accidentally allow unauthenticated content writes.
    _res.status(401).json({ message: "authentication required", requestId: _req.requestId });
  });
```

### 2.2 Identity from the session, not the body

```ts
const authedReq = req as Request & { user?: { userId: number; username: string } };
const reviewerId = authedReq.user?.userId ?? null;
const reviewData = insertContentReviewSchema.parse({
  ...req.body,
  reviewerId,
});
```

### 2.3 Public content app uses the real authenticator

```ts
import { authenticateToken } from "./auth.js";
...
registerContentRoutes(app, { requireAuth: authenticateToken });
```

Public reads remain public. Only the review write path is protected.

---

## 3. Test coverage

`server/content-routes-auth.test.ts` (untracked in the worktree) contains 5 HTTP-level tests:

| # | Test | Expected |
|---|---|---|
| 1 | POST without authentication | 401 |
| 2 | POST with a valid authenticated session | 201 |
| 3 | Client-supplied `reviewerId` is ignored | Session user id persisted (observed 42) |
| 4 | `GET /api/content/surahs` | 200 (public read preserved) |
| 5 | Invalid bearer token | 403 |

The file is included in `npm run test:p0`.

---

## 4. Executed evidence

`npm run test:p0` on the current working tree:

```
tests 1103
suites 138
pass 1103
fail 0
skipped 0
duration_ms 42188.6784
```

The SEC-1 cases were observed in the run output:

| Assertion | Result |
|---|---|
| Unauthenticated POST | 401 |
| Authenticated POST | 201 |
| Forged `reviewerId` ignored; persisted value = session user (42) | PASS |
| Public `GET /api/content/surahs` | 200 |
| Invalid token | 403 |

This is a real HTTP integration test through the Express app, not a unit mock of the middleware.

---

## 5. Git and deployment status

| State | SEC-1 fix present? |
|---|---|
| Worktree files | **Yes** |
| Worktree HEAD `c14cdc6` | **No** — vulnerable pattern still committed |
| `origin/main` `321ff6f` | **No** — vulnerable pattern still committed |
| Pushed | No |
| PR / merge | No |
| Deployed | No |

`git status` classifies `server/content-routes.ts`, `server/create-public-content-app.ts`, and `server/content-routes-auth.test.ts` as changed/untracked, not committed.

---

## 6. Risk assessment

| Factor | Assessment |
|---|---|
| Attack surface | Public `/api/content/reviews` POST on the Vercel content function |
| Authentication required in deployed code | No |
| Identity integrity | `reviewerId` fully caller-controlled |
| Persistence availability | Content function uses `DATABASE_URL`; if the database is writable, a review row could be inserted |
| Exploit attempted | **No** |
| Severity | High (unauthenticated content mutation / audit-trail poisoning) |
| Urgency | Fix should be committed and deployed before any content-review feature is exposed to users |

The deployed main API returns 503 for missing `JWT_SECRET`, but the public content function is a separate entry point and does not depend on `JWT_SECRET`. The 503 does **not** protect the review write path.

---

## 7. Verdict

**SEC-1 = IMPLEMENTED + TESTED locally; NOT COMMITTED; NOT DEPLOYED; Production remains OPEN by inspection.**

Do not report SEC-1 as "fixed in Production". The correct statement is:

> The fix exists in the isolated worktree and passes 5/5 HTTP integration tests. It is not committed, pushed, or deployed.
