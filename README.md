# OpenResty Keycloak Gateway

A production-pattern authentication gateway built with **OpenResty (Nginx + Lua)** and **Keycloak** sitting in front of a **Next.js** frontend and a **Laravel** REST API.

Every request goes through a single entry point. The gateway handles the full OIDC flow, injects user identity headers, and enforces role-based access control before any request reaches an upstream service.

## Architecture

```
Browser
  │
  ▼
OpenResty :8080  (gateway — Lua OIDC logic)
  ├── /                  → Next.js :3000   (public, optional auth)
  ├── /stores            → Next.js :3000   (public, optional auth)
  ├── /auth/login        → Keycloak OIDC flow → /stores
  ├── /auth/logout       → Keycloak end_session → /
  ├── /auth/callback     → lua-resty-openidc callback handler
  ├── /api/*             → Laravel :8000   (requires valid session)
  └── /realms/*          → Keycloak :8080  (proxied for browser redirects)

Keycloak :8080  ←→  PostgreSQL :5432
```

### Auth flow

1. Unauthenticated users can browse `/stores` (public read).
2. Clicking **Login** hits `/auth/login` which triggers an OIDC Authorization Code flow.
3. After Keycloak authenticates the user, the gateway validates the tokens, stores the session in a signed cookie, and injects `X-User-*` headers into every proxied request.
4. The Laravel backend trusts these headers via a shared `X-Internal-Token` secret — it never performs token validation itself.
5. Role enforcement (`store-manager`) is applied both in the Next.js UI (hide/show CRUD controls) and in the Laravel policy layer (Gate::authorize).

## Stack

| Layer | Technology |
|---|---|
| Gateway | OpenResty 1.21 + lua-resty-openidc + lua-resty-session 3.8 |
| Identity | Keycloak 25 |
| Frontend | Next.js 14 (App Router, Server Components) |
| Backend | Laravel 11 REST API |
| Database | PostgreSQL 16 (Keycloak) + SQLite (stores) |

## Quick start

```bash
make setup   # copy .env.example → .env
make build   # build all images  (~5 min on first run, Composer install)
make up      # start all services
```

Open **http://localhost:8080** — the stores list is visible without login.

### Test accounts

| User | Password | Role |
|---|---|---|
| alice | `lua123` | `store-manager` — can create, edit, delete stores |
| bob | `lua123` | *(none)* — read-only access |

### Keycloak admin

http://localhost:8082 — `admin` / `admin`

## Environment

Copy `.env.example` to `.env` before the first run (`make setup`). Key variables:

| Variable | Description |
|---|---|
| `PUBLIC_URL` | Public base URL of the gateway (default `http://localhost:8080`) |
| `SESSION_SECRET` | HMAC key for session cookies — must be the same across all gateway workers |
| `INTERNAL_TOKEN` | Shared secret between the gateway and the Laravel backend |
| `OIDC_SSL_VERIFY` | Set to `yes` in production when Keycloak is behind HTTPS |
| `KEYCLOAK_CLIENT_SECRET` | OIDC client secret (pre-configured in the demo realm) |

## Identity model — why there is no `users` table

User accounts and roles live entirely in Keycloak. Laravel has no database table for users and performs no token validation. By the time a request reaches the backend, the gateway has already authenticated the user and injected their identity as trusted HTTP headers:

```
X-User-ID:    121e9f18-9538-43e3-8ef4-95d804bf97cd
X-User-Email: alice@example.com
X-User-Name:  Alice
X-User-Roles: store-manager
X-Internal-Token: <shared-secret>
```

The `AuthenticateFromGatewayHeaders` middleware reads these headers, verifies the `X-Internal-Token` shared secret to confirm the request came from the gateway, and constructs a `GenericUser` in memory:

```php
Auth::setUser(new GenericUser([
    'id'    => $request->header('X-User-ID'),
    'email' => $request->header('X-User-Email'),
    'name'  => $request->header('X-User-Name'),
    'roles' => explode(',', $request->header('X-User-Roles', '')),
]));
```

`GenericUser` is a Laravel built-in that implements `Authenticatable` without requiring an Eloquent model or a database query. It exposes its constructor array as dynamic properties, so `Auth::user()->roles` works transparently throughout the request lifecycle — in policies, gates, and controllers.

The `StorePolicy` reads from it directly:

```php
public function create(GenericUser $user): bool
{
    return in_array('store-manager', $user->roles ?? []);
}
```

### Responsibility split

| Concern | Where |
|---|---|
| User authentication, MFA, SSO | Keycloak |
| User storage and role assignment | Keycloak |
| Token validation, session management | Gateway (lua-resty-openidc) |
| In-request identity (`Auth::user()`) | `GenericUser` (in memory, per request) |
| Business permission checks | Laravel `StorePolicy` + `Gate::authorize()` |

### Implications

- **No `Auth::login()` / `Auth::logout()`** on the Laravel side — the session lives in the gateway cookie, not in Laravel.
- **`GenericUser` is ephemeral** — rebuilt from headers on every request, never persisted.
- **Adding user-specific data** (preferences, audit logs) means storing it keyed by `X-User-ID` (the Keycloak UUID) in your own tables, without a foreign key to a local `users` table.

## Scaling considerations

### What scales without changes

**Laravel and Next.js are stateless.** Laravel reconstructs the `GenericUser` from headers on every request — no auth database query, no server-side session. You can run any number of instances behind a load balancer with no coordination required. Next.js Server Components work the same way.

**The OpenResty gateway is efficient by design.** Nginx handles tens of thousands of concurrent connections per process. JWT role extraction uses `openidc.jwt_verify()` with a JWKS cache (`lua_shared_dict jwks`) — the signature check is local after the first fetch. `worker_processes auto` already uses all available CPUs.

**Horizontal gateway scaling is trivial** because `lua-resty-session` uses client-side cookie storage by default: session data (tokens, user info) is encrypted and signed inside the browser cookie, not on the server. Any gateway instance can read any session as long as they share the same `SESSION_SECRET`. No sticky sessions needed.

### The critical limit: cookie size

Each JWT stored in the session cookie is 500–2000 bytes. With `id_token + enc_id_token + access_token + user` all stored together, you can easily approach or exceed the **4 KB browser/proxy cookie limit**. A truncated cookie silently fails signature verification and loops back to the login page.

At scale, switch to Redis as the session store — only a session ID travels in the cookie, the payload stays server-side:

```lua
-- gateway/lua/auth.lua  session_opts()
return {
    secret  = SESSION_SECRET,
    storage = "redis",
    redis   = { host = "redis", port = 6379 },
}
```

All gateway instances point at the same Redis cluster; the rest of the code is unchanged.

### What would need attention in a real production deployment

| Concern | Current state | At scale |
|---|---|---|
| Session storage | Client-side cookie (4 KB limit) | Shared Redis between all gateway instances |
| Token revocation | None — role changes in Keycloak only take effect at token expiry | Short token lifetime (5–15 min) or active introspection endpoint |
| Keycloak | `start-dev`, single node | `start` mode + Infinispan clustering for HA |
| `X-Internal-Token` | Static shared secret | Zero-downtime rotation (dual-token window) or mTLS between gateway and upstreams |
| JWKS / discovery cache | Per-instance `lua_shared_dict` | Each instance re-fetches independently — benign, but adds Keycloak load at startup |

### The pattern itself is battle-tested

This architecture is a **BFF (Backend for Frontend)** combined with **trusted header propagation** — the same pattern used by Netflix (Zuul / Spring Cloud Gateway), Airbnb, and most microservice platforms. The backend never authenticates directly; it trusts what the gateway says. At very large scale the gateway becomes a service mesh (Istio / Envoy) but the principle is identical.

The main risk specific to this pattern is the **shared secret attack surface**: any process that can forge the `X-Internal-Token` header gains full backend access without authentication. The mitigation is strict network isolation — the backend must only be reachable from the gateway, never from the public internet. Docker Compose already enforces this via `app-network`; in production this maps to a private VPC subnet with no inbound rules from outside.

## Running the tests

The backend has a PHPUnit / Pest test suite covering the full store API.

```bash
# Run all tests inside the running container
docker exec backend php /app/vendor/bin/pest

# Or with verbose output
docker exec backend php /app/vendor/bin/pest --testdox
```

Tests use an in-memory SQLite database and a fixed `INTERNAL_TOKEN` defined in `phpunit.xml` — no running services required beyond the container itself.

### What is covered

- `X-Internal-Token` validation (missing / wrong token → 401)
- `GET /api/stores` — list ordering, meta headers, 404 for unknown
- `POST /api/stores` — create with manager role, 403 without role, 422 on validation errors (including empty `opening_hours` strings)
- `PATCH /api/stores/{id}` — update, 403, 404, validation
- `DELETE /api/stores/{id}` — delete, 403, 404

## Useful commands

```bash
make logs            # tail all service logs
make logs-gateway    # tail gateway logs only (Lua errors, OIDC flow)
make down            # stop, keep volumes
make clean           # stop + delete volumes (resets DB and sessions)
```

## Security

> **This project is a proof of concept.** It intentionally omits several security hardening measures that would be required before any production deployment. The known gaps are listed below with an explanation of why each one is left open in this context.

### What has been addressed

| Item | Implementation |
|---|---|
| OIDC state / nonce validation | Handled by lua-resty-openidc; stale sessions are destroyed and the flow is restarted cleanly |
| Session secret shared across workers | `SESSION_SECRET` is read at module load and passed as `session_opts` to every `resty.session` call — prevents cross-worker session forgery |
| Access token signature verification | `openidc.jwt_verify()` validates the JWT signature against the JWKS (cached in `lua_shared_dict`) before trusting role claims |
| Authorization on every API write | `Gate::authorize()` is called explicitly in every controller method |
| Internal token not in git history | `.env` is listed in `.gitignore` and was never committed |
| Browser probe isolation | `/.well-known/` and `/favicon.ico` return 404 before touching the OIDC session |

### Known gaps — not addressed in this POC

**Wildcard redirect URI in Keycloak** (`auth/realm-export.json`)

`redirectUris: ["http://localhost:8080/*"]` allows any path under the gateway as a valid redirect destination. An attacker could craft an authorization request with an arbitrary `redirect_uri` to intercept authorization codes. **Fix for production:** restrict to the exact callback URI (`/auth/callback`).

**Hardcoded secrets in `realm-export.json`**

The Keycloak client secret (`openresty-secret`) and test user passwords (`lua123`) are committed in plaintext. In a real deployment these would be injected at runtime via environment variables and the realm export would contain only placeholders. Left as-is here for demo reproducibility.

**No rate limiting on authentication endpoints**

`/auth/login`, `/auth/callback`, and `/api/` have no `limit_req` directives. A real deployment would add nginx rate limiting to prevent brute-force and DoS attacks.

**No Content Security Policy**

Only `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff` are set. Production would require a full CSP header, `Strict-Transport-Security`, and `Referrer-Policy`.

**`OIDC_SSL_VERIFY` defaults to `"no"`**

All Keycloak backchannel calls (token exchange, JWKS fetch) skip certificate validation. This is intentional for the local HTTP dev environment. The env var is documented and must be set to `yes` with proper certificates in any deployment over HTTPS.

**No token revocation check**

If a user's roles are changed in Keycloak, the gateway keeps serving the old roles until the access token expires (default: 5 minutes in this realm). A production system would either use short token lifetimes or call the Keycloak introspection endpoint on each request.

**Static `X-Internal-Token` with no rotation**

The shared secret between the gateway and Laravel is a static value. Any process on the Docker internal network that knows this value can forge any user identity. Production would use mTLS or a rotating JWT instead of a pre-shared secret.

**No session ID regeneration after login**

The session is not re-keyed after a successful Keycloak authentication, which leaves a theoretical session fixation window. lua-resty-openidc uses state/nonce to detect replay, which mitigates the practical risk, but formal session regeneration is not implemented.

**No audit logging**

Authentication events, role checks, and store mutations are not written to a structured audit log. GDPR-compliant deployments would require an immutable log of who did what and when.

**No API rate limiting**

Laravel endpoints have no `throttle:` middleware. In production, per-user rate limits would prevent data harvesting and API abuse.

## Project structure

```
.
├── gateway/
│   ├── nginx.conf          # OpenResty server config and location routing
│   └── lua/auth.lua        # OIDC authenticate / authenticate_optional / logout
├── frontend/
│   └── app/
│       ├── layout.tsx      # Root layout — reads X-User-* headers, Login/Sign out nav
│       ├── page.tsx        # Public landing page
│       └── stores/         # Store list, form modal, delete modal, toast notifications
├── backend/
│   ├── app/Http/
│   │   ├── Controllers/StoreController.php
│   │   ├── Middleware/AuthenticateFromGatewayHeaders.php
│   │   ├── Requests/       # Form validation + authorize()
│   │   └── Policies/StorePolicy.php
│   └── tests/Feature/StoreControllerTest.php
└── auth/
    └── realm-export.json   # Keycloak realm with demo users and store-manager role
```
