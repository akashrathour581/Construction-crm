# ForgeCRM — Construction CRM & Preconstruction Bid Follow-Up

Internal web application for a construction company, in two halves that share one
directory and one task queue:

* **Sales CRM** — companies, contacts, opportunities (bid log), interactions, proposals.
* **Bid Follow-Up** — bidding projects → trade packages → subcontractor bidders, with an
  automatic call queue.

React 19 + Vite frontend, Django 5.2 + DRF backend, PostgreSQL, Redis and Celery.

---

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, Vite 7, TypeScript (strict), Tailwind v4, shadcn/ui (Radix), Lucide |
| Routing | React Router 7, lazy routes |
| Server state | TanStack Query 5 |
| Client state | Redux Toolkit (session, layout, table preferences) |
| Forms | React Hook Form + Zod |
| HTTP | Axios with JWT access/refresh interceptors |
| Charts | Recharts |
| Backend | Django 5.2, DRF 3.16, SimpleJWT, django-filter |
| Database | PostgreSQL (SQLite fallback for a zero-setup local run) |
| Background | Celery + Redis (`django-celery-beat`) |

**State split.** TanStack Query owns everything from the server; Redux owns the session,
sidebar/theme and table preferences. No record lives in both.

---

## Running it

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # PowerShell:  .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
cp .env.example .env

python manage.py migrate
python manage.py seed_reference_data          # trades + decline reasons
python manage.py create_user --email you@example.com --first-name Your --last-name Name --role Owner
python manage.py runserver                    # http://127.0.0.1:8000/api/
```

### Frontend

```bash
pnpm install
cp .env.example .env                          # VITE_API_BASE_URL=http://localhost:8000/api
pnpm dev                                      # http://localhost:5173
```

### Everything at once (Docker)

```bash
cp .env.example .env          # then set DJANGO_SECRET_KEY — compose refuses to start without it
docker compose --profile prod up -d --build

# The Postgres volume starts empty. Migrations and reference data run automatically;
# create the first account yourself:
docker compose exec api python manage.py create_user \
  --email you@example.com --first-name Your --last-name Name --role Owner --password "..."
```

SPA on **:8080**, API on **:8000**. `--profile dev` swaps the nginx SPA for the Vite dev
server on :5173 with hot reload, keeping the same API, database and Redis.

Two things worth knowing about this file:

* **compose reads the root `.env`, never `backend/.env`.** That is why the root file holds
  both the `VITE_*` variables and the compose interpolation variables.
* Generate `DJANGO_SECRET_KEY` with `python -c "import secrets;
  print(secrets.token_urlsafe(64))"` — Django's own `get_random_secret_key()` emits `$`,
  which compose interprets as variable interpolation and silently mangles.

### Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm preview` | Frontend |
| `pnpm typecheck` / `pnpm lint` | Frontend checks |
| `python manage.py test` *or* `pytest` | Backend test suite |
| `python manage.py check --deploy` | Production settings audit |

---

## Environment variables

**Frontend** (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Base URL of the Django API |
| `VITE_APP_NAME` | `ForgeCRM` | Product name in the shell and title |

In Docker these are read **at container start**, not baked into the build — see
[Docker](#docker).

**Backend** (`backend/.env`, documented in `backend/.env.example`)

| Variable | Purpose |
| --- | --- |
| `DJANGO_SECRET_KEY` | Required when `DJANGO_DEBUG=false` — startup fails without it |
| `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS` | Standard Django settings |
| `DATABASE_URL` | Postgres DSN; omit for the SQLite fallback |
| `REDIS_URL`, `CELERY_TASK_ALWAYS_EAGER` | Background work |
| `JWT_ACCESS_MINUTES`, `JWT_REFRESH_DAYS` | Token lifetimes (30 min / 7 days) |
| `CORS_ALLOWED_ORIGINS`, `FRONTEND_BASE_URL` | Where the SPA is served from |
| `GOING_COLD_DAYS` (30) | "Going cold" threshold in the CRM report |
| `PROPOSAL_AGING_DAYS` (14) | When a pending proposal is flagged as aging |

---

## Project structure

```
backend/
  config/            settings, URLs, Celery
  apps/
    core/            base models, permission matrix, audit log, viewset mixins
    accounts/        User (email login, role), auth endpoints
    directory/       Company, Contact, Trade — the one shared address book
    crm/             Opportunity, Interaction, Task, Proposal
    bidding/         BiddingProject → Package → Bidder, BidderActivity, DeclineReason
    notifications/   Notification, preferences, Celery sweeps
    reports/         dashboard, CRM home, CRM + bid reports
  tests/             118 tests

src/
  api/               axios client, DRF case transforms, error normalisation, pagination
  components/
    ui/              shadcn/ui primitives
    common/          DataTable, form fields, page shells, states, ErrorBoundary
    layout/          sidebar, header, breadcrumbs, global search, notifications
    charts/          shared Recharts theme
  features/          auth, directory, crm, bidding, dashboard, notifications, users
  pages/             route-level components, one folder per area
  hooks/ lib/ schemas/ services/ store/ types/ utils/
```

`pages/` holds thin route components; `features/` holds the hooks, dialogs and components
they compose. Business logic never lives in a page.

---

## Roles and permissions

Eight roles: **Owner, Admin, Operations Coordinator, Project Manager, Preconstruction
Manager, Preconstruction Coordinator, Estimator, Viewer**.

The matrix lives in **`backend/apps/core/permissions.py`** and nowhere else. Rules are
`"{resource}:{action}"` with wildcards and an explicit **deny** list that always wins —
that is how `Viewer` holds `*:view` without also gaining `financial:view`.

* Every write endpoint is gated by `CapabilityPermission` **server-side**.
* Money and confidential fields are stripped from responses for roles without
  `financial:view` / `confidential:view` — the key is **absent**, not zeroed, so nothing
  can be inferred from its presence.
* The frontend receives the user's flat capability list at sign-in and uses it only to
  decide what to *offer*. It never re-implements the matrix.
* Editing a directory record is granted widely; **archiving** one is limited to Owner,
  Admin and Operations, because removing a shared company affects everyone's work.

`GET /api/meta/` serves the role definitions and thresholds to the UI, so the Settings →
Roles table can never drift from what the API enforces.

---

## Business rules that are enforced, not just displayed

| Rule | Where |
| --- | --- |
| Open opportunity with no scheduled follow-up is flagged | `needs_follow_up` on the API; badge in the list, alert on the detail page, panel on CRM Home |
| Pending proposal 14+ days old shows an aging warning | `Proposal.is_aging`, `?aging=true` filter |
| Bidder with a due/overdue follow-up appears in the Call Queue | `/api/call-queue/` |
| Bid received closes the open bidder follow-ups | `mark_bid_received` action |
| Decline closes the open follow-ups | `decline` action |
| Decline must capture a reason | `decline` rejects the request without one |
| Bidder history survives every status change | `BidderActivity` is append-only |
| Financial and confidential information is permission-protected | Serializer mixins, checked in tests |
| Viewer is read-only | Capability matrix |
| Records are archived, never hard-deleted | `DELETE` maps to archive; `restore` action |
| CRM → Bid Follow-Up transfer leaks no financials | Only name, client, location and bid date are copied |
| Every action is attributed to the authenticated user | `AuthoredModel` + `AuditLog` |

An outcome logged against a bidder **suggests** the next status (no answer → Attempted,
will submit → Bid expected, and so on). The suggestion is computed server-side and the
coordinator can accept, override or ignore it.

---

## API

Base URL `/api`. DRF router conventions (plural, trailing slash, custom actions as
sub-paths). Pagination is `PageNumberPagination` with `?page` / `?page_size`; filtering
via `django-filter`, plus `?search=` and `?ordering=`.

```
POST   /auth/login/            /auth/token/refresh/   /auth/logout/
GET    /auth/me/               /meta/                 /audit/
       /companies/  /contacts/  /trades/  /directory/  /directory/search/
       /opportunities/         + change_status, transfer_to_bidding
       /interactions/  /tasks/ + complete, reschedule, reassign, counts
       /proposals/?aging=true
       /projects/  /packages/  /bidders/  /bidder-activities/  /decline-reasons/
       /bidders/{id}/ log_activity | mark_bid_expected | mark_bid_received | decline
       /call-queue/  /dashboard/  /crm/home/  /reports/crm/  /reports/bidding/
       /notifications/ + unread-count, read, read-all, preferences
```

The frontend speaks camelCase throughout; `src/api/transform.ts` converts to and from
snake_case in the axios interceptors — including the `?ordering=` **value**, which is a
field name (`occurredAt` → `occurred_at`). Numeric primary keys are coerced to strings so
the client is indifferent to `AutoField` vs `UUIDField`.

Errors follow DRF (`{"detail": …}`, `{"field": ["…"]}`, SimpleJWT's `code`) and are
normalised into one `ApiError`; field errors are mapped back onto the matching form input.

---

## Auth

Access + refresh tokens (SimpleJWT, rotation and blacklisting on). "Keep me signed in"
stores them in `localStorage`, otherwise `sessionStorage`, so a shared workstation drops
the session on tab close.

A **single-flight refresh queue** in `src/api/client.ts` means eight parallel 401s share
one refresh call and are replayed once — without it a dashboard would invalidate its own
rotating refresh token.

---

## Docker

```bash
docker compose --profile prod up --build
```

Brings up Postgres, Redis, the API (migrations + reference data on start), a Celery
worker with beat, and nginx serving the built SPA.

**Runtime configuration.** Vite normally inlines `import.meta.env` at build time, which
would mean one image per environment. Instead `docker/docker-entrypoint.sh` regenerates
`/usr/share/nginx/html/config.js` on every start and `src/lib/env.ts` reads
`window.__APP_CONFIG__` first — so one image is promoted from staging to production by
changing an environment variable.

---

## Verification performed

| Check | Result |
| --- | --- |
| `pytest` (backend) | **118 / 118 pass** |
| `python manage.py check` / `check --deploy` | clean |
| `pnpm typecheck` (strict, `noUnusedLocals`, `verbatimModuleSyntax`) | pass |
| `pnpm lint` | 0 errors (4 `react-refresh` warnings from shadcn-style variant exports) |
| `pnpm build` | pass — entry chunk 73 kB (22 kB gzip) |
| Live end-to-end API flow | login → company → opportunity → **transfer with no financial leak** → package → bidder → log activity (status suggested and applied) → call queue → bid received closes the follow-up → queue empties → dashboard and CRM Home aggregate correctly |
| CORS preflight from the Vite origin | 200, correct `Access-Control-Allow-Origin` |
| Frontend dev server | serves and transforms modules |
| **Full Docker stack** | all five containers healthy (db, redis, api, web, worker); migrations + reference data seeded on start; the same end-to-end flow passes against Postgres; Viewer gets 403 on create and never receives `estimated_value`; SPA deep links and runtime `config.js` injection both work |
| **Browser walkthrough** (headless Chrome) | sign-in works; all 16 screens plus an opportunity detail page render with content; **zero** uncaught exceptions, console errors or failed requests |

> A note for whoever touches `vite.config.ts` next: do **not** add a custom `manualChunks`
> that puts React in its own vendor chunk. It produces a blank page with
> `TypeError: Cannot set properties of undefined (setting 'Activity')`, because chunks
> that touch React's namespace can then be evaluated before React itself. The routes are
> already lazily imported, which is where the real loading win comes from.

**Not yet verified:** click-through of every screen in a real browser, and behaviour under
concurrent multi-user load.

---

## Notes

* `_legacy-next/` holds the original Next.js prototype this app was migrated from. It is
  git-ignored and safe to delete.
* Property owners, general contractors, architects, subcontractors and suppliers are all
  `Company` rows distinguished by `company_type` — that is what keeps one directory
  across both halves of the product. "Subcontractors" in the Bid Follow-Up nav is the
  same list, filtered.
