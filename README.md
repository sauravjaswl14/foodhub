# FoodHub

A multi-tenant food marketplace. Customers browse categories, dishes and restaurants freely, then register or sign in to order. Orders move through a live status pipeline and the rider's position is tracked on a map.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL · Motion · GSAP (ScrollTrigger) · Three.js (react-three-fiber) · Leaflet

## Run it

```bash
npm install
cp .env.example .env          # then set the two JWT secrets (openssl rand -base64 48)
npm run db:up                 # Postgres 16 in Docker (or point DATABASE_URL at your own)
npm run db:push               # create the tables
npm run db:seed               # two demo tenants + every role
npm run dev                   # http://localhost:3000
```

All seeded accounts use the password **`Password123!`**.

| Tenant | URL | Accounts |
| --- | --- | --- |
| FoodHub (San Francisco, $) | http://localhost:3000 | `customer@` `owner@` `owner2@` `rider@` `admin@` `foodhub.dev` |
| Kathmandu Eats (Rs) | http://kathmandu.localhost:3000 *(or `/?tenant=kathmandu`)* | `customer@` `owner@` `rider@` `admin@` `kathmandu.dev` |
| Platform | any host | `super@foodhub.dev` → `/platform` |

The login page shows one-click chips for these in development.

## Try the tracking flow (about two minutes)

Use three browser windows (or one normal + two private) so the sessions don't collide.

1. **Customer** `customer@foodhub.dev` → `/orders`. A seeded order is already *out for delivery*, so open it and watch the rider marker.
2. Or place a fresh one: add food from a single restaurant, **Checkout**, drop a pin, **Place order**.
3. **Owner** `owner@foodhub.dev` → `/dashboard` → *Orders*: **Accept** → **Start preparing** → **Mark ready**. The customer's timeline updates within a few seconds.
4. **Rider** `rider@foodhub.dev` → `/rider`: **Take this delivery**, then **Simulate ride** (or **Share my live location** to use real GPS). The customer's map now shows the rider gliding toward the house with a live ETA.
5. Rider taps **Mark delivered**. Done.

## How it fits together

### Multi-tenancy
* Every business table has a `tenantId`; every query is scoped by it (see `src/lib/scope.ts`, `src/lib/catalog.ts`, the API routes).
* `src/middleware.ts` resolves the tenant from the **sub-domain** (`kathmandu.localhost`), then a dev/opt-in `?tenant=` override, then a custom domain, then `DEFAULT_TENANT`. It strips any client-supplied `x-tenant-*` headers so a tenant can't be spoofed.
* Each tenant has its own brand colour (it re-themes the whole UI through a CSS variable, with automatic readable text colour), currency, fees, tax and map centre.
* Sessions are **host-only cookies**, and a token is only accepted on the tenant it was issued for. Platform `SUPER_ADMIN`s have no tenant and act as admin on whichever tenant they visit.
* To add a tenant: sign in as the platform admin → `/platform` → **New tenant** (creates the tenant and its first admin).

### Auth: cookies, sessions, JWT access + refresh
| Cookie | Path | Lifetime | Purpose |
| --- | --- | --- | --- |
| `fh_at` | `/` | 15 min | access JWT, `httpOnly`, `SameSite=Lax`, `Secure` in production |
| `fh_rt` | `/api/auth` | 7 days | refresh JWT, only ever sent to the auth endpoints |
| `fh_sess` | `/` | 7 days | flag so middleware knows a refresh is possible |

* Each login creates a **`Session` row** (device, IP, expiry). The refresh token is stored **hashed**.
* **Rotation with reuse detection:** every refresh issues a new refresh token (compare-and-swap in the DB). Replaying an old token revokes the whole session; a short grace window absorbs parallel-tab races.
* Page navigations with an expired access token bounce through `GET /api/auth/refresh?next=…` (server components can't set cookies); XHR calls get a transparent `POST /api/auth/refresh` + retry from `src/lib/client/api.ts`.
* Logout, disabling a user, changing their role or resetting their password **revokes sessions immediately**.
* Extras: bcrypt hashing, constant-time login for unknown emails, rate limits on login/register/orders, Origin check on unsafe methods, open-redirect-safe `?next=`.

### Roles
| Role | Can |
| --- | --- |
| Customer | browse, order, track, cancel while *Placed* |
| Owner | manage **their own** restaurants, dishes and categories; accept / prepare / ready their orders |
| Rider | take *Ready* orders, dispatch, deliver, publish location |
| Admin | everything inside the tenant: categories, restaurants (assigns owners), dishes, orders, riders, people, branding and fees |
| Super admin | create / suspend tenants |

Categories created by the admin are tenant-wide; owners add their own and can file dishes under any active category.

### Order lifecycle
`PLACED → RECEIVED → PREPARING → READY → DISPATCHED → DELIVERED` (and `CANCELLED`). The allowed transitions and who may trigger each one live in one table, `src/lib/orderFlow.ts`, used by both the API (enforcement) and the UI (which buttons to show). Every change appends an `OrderEvent` (the timeline). Prices are always recomputed on the server; a status change is a compare-and-swap so two clicks can't skip a stage.

### Live tracking
The rider console posts a position every few seconds (`/api/rider/location`). The customer's page polls `/api/orders/:id/track` every 3.5 s (paused while the tab is hidden) and eases the marker between fixes. The rider's position is only shared while the order is **out for delivery**.

### Motion and 3D
* **Hero:** a procedural 3D burger (react-three-fiber). It drops in layer by layer on load, then GSAP ScrollTrigger scrubs it apart as you scroll.
* **Delivery section:** a second Three.js scene (scooter on a looping road in your tenant's brand colour) beside a ScrollTrigger-scrubbed status timeline. The WebGL loop only runs while it's on screen.
* **Motion** (`motion/react`) handles the cart drawer, shared-layout category pills and nav pill, filtered-grid transitions, toasts, modals and the tracker.
* `prefers-reduced-motion` is respected everywhere; WebGL failure falls back to an emoji.

## Project map
```
prisma/schema.prisma, seed.ts
src/middleware.ts                    tenant resolution + page protection
src/lib/auth/{tokens,session}.ts     JWT, session rotation, guards
src/lib/{tenant,scope,orders,orderFlow,geo,validators}.ts
src/app/api/**                       auth, manage (CRUD), orders, rider, platform
src/app/**/page.tsx                  storefront, checkout, orders, dashboard, rider, platform
src/components/three/                burger + scooter scenes
src/components/dashboard/            config-driven CRUD, orders board, stats, users, settings
```

## Notes before going to production
* **Set real `JWT_*` secrets** (the app refuses to start signing with the dev ones when `NODE_ENV=production`) and serve over HTTPS.
* **Card payments are simulated.** Wire a provider (e.g. Stripe) in `POST /api/orders` before marking anything `PAID` for real.
* **Rate limiting is in-memory**; use Redis/Upstash when running more than one instance.
* **Tracking uses polling** for simplicity. At scale, swap it for SSE or WebSockets, since the payload is already shaped for it.
* Map tiles come from the public OpenStreetMap server, which has a [usage policy](https://operations.osmfoundation.org/policies/tiles/); use a tile provider for real traffic. Rider routes are drawn as smooth curves, not turn-by-turn directions (plug in OSRM/Mapbox for that).
* Wildcard DNS (`*.yourdomain.com`) plus `NEXT_PUBLIC_ROOT_DOMAIN` enables tenant sub-domains; set `ALLOW_TENANT_OVERRIDE=false` if you don't want `?tenant=` in production.
* Dish photos are optional URLs; without one the UI shows the emoji.
* Uses `prisma db push`. Switch to `prisma migrate dev` once you want migration history.
