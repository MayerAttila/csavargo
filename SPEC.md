# Csavargó auth

## §G
Hungarian email auth; immediate dashboard access; optional verification.

## §C
Fastify + Better Auth 1.7.19 + Prisma 7/PostgreSQL. Next.js 16 custom Tailwind UI.
Same-origin proxy. Mailpit dev; Resend production. Existing UserProfile data preserved.

## §I
I.auth: `/api/auth/*` → Better Auth client/server contract.
I.me: `GET /api/me` → `{user:{id,name,email,emailVerified,image?}}`; unauthenticated → 401.
I.web: `/belepes`, `/regisztracio`, `/elfelejtett-jelszo`, `/uj-jelszo`, `/email-megerosites`, `/attekintes`.
I.env: public auth origin; private backend URL; DB URL; auth secret; SMTP/Resend sender.
I.map: `/terkep`; MapPoint `{id,label,coordinates:[longitude,latitude],address?,source?}`; controlled MapCanvas + camera commands; public `NEXT_PUBLIC_GEOAPIFY_MAP_KEY`.
I.trip: `/utazasok` list; `/utazasok/uj` create; `/utazasok/:slug` planner; `GET/POST /api/trips`, `GET/PUT /api/trips/:slug` → account trips.
I.trip-attachments: stop ticket → list/upload/download/delete via `/api/trips/:slug/attachments`; saved stop date + id.
I.trip-edit: card edit → `/utazasok/:slug/szerkesztes`; versioned name, destination, date update.
I.companions: `/utitarsak`; `GET/POST /api/companions`, `POST /api/companions/:id/accept`, `DELETE /api/companions/:id`.
I.trip-invitations: owner `/utazasok/:slug/meghivasok`; recipient inbox on `/utazasok`; accepted read-only `/utazasok/megosztott/:id`; `/api/trips/:slug/invitations` & `/api/trip-invitations`.
I.cover: `GET /api/trips/:slug/cover` → owner-only `{cover}`; Wikimedia thumbnail + creator + license + source, or null.
I.map-search: authenticated POST `/api/maps/{suggest,retrieve,category,categories}`; OpenAPI contract; runtime search and map switches.

## §V
V1: Fastify guard checks DB session; unverified users allowed; expired/revoked sessions rejected.
V2: passwords 8–128 chars; reset ≤1h; verification ≤24h; reset revokes sessions.
V3: cookies HttpOnly/Lax; Secure production; no browser token storage; proxy preserves all Set-Cookie.
V4: auth trusted origins explicit; DB rate limits 100/min; sensitive auth routes 5/min.
V5: UI/email Hungarian; safe error mapping; generic reset confirmation; registration survives mail failure.
V6: UserProfile preserved; auth migration additive; no destructive DB reset.
V7: server-rendered dashboard protected/no cache; logout clears private query cache.
V8: /api/me Zod/OpenAPI source; web types generated; health tests independent of DB.
V9: auth request logs redact token path segments & query values.
V10: auth forms POST; controls disabled before hydration; credentials never submitted through native GET fallback.
V11: login/signup confirms fresh session before full `/attekintes` navigation; logout clears private queries before full `/belepes` navigation.
V12: `(public)`/`(protected)` groups preserve URLs; protected layout + private-data pages require server session; memoization scoped to server request.
V13: one app-wide React Hot Toast; shared success/error/loading/promise API; automatic safe query/mutation/page errors; form validation/outcomes toast-only + aria-invalid; navigation success notice one-shot/static code only; blocked storage never blocks navigation.
V14: auth errors use known safe codes + HTTP status + operation-specific Hungarian fallback; origin/name/unavailable failures have machine codes; internal server messages never displayed.
V15: root/VS Code development startup ensures DB + SMTP availability and migrations before new backend; service startup idempotent; VS Code backend terminal shows setup or follows running API.
V16: shared Input type selects native type/icon/floating label/autocomplete; name → text; accessible label floats on focus/value; password toggle preserves value/no submit; native props/ref forwarded; errors toast-only; reduced-motion honored.
V17: sidebar only inside protected shell; desktop rail expands on hover/keyboard focus, collapses on navigation selection; mobile modal traps focus/closes Escape/navigation/desktop resize; inactive future routes never navigate; logout clears private queries; theme controls deterministic before hydration.
V18: `/terkep` protected; reusable map independent of auth/demo/business storage; points memory-only; Budapest zoom11 + 3 manual fixtures; reset restores fixtures/view.
V19: MapLibre client-only; one instance/mount; same-origin bundled worker loads before GeoJSON style renders in Chromium; listeners/markers/observer disposed; style/theme changes preserve camera/points; resize follows container; 2D; attribution visible.
V20: Geoapify autocomplete/details ≥3 chars, 500ms debounce, ≤5 results, hu, per-session UUID; abort/stale responses ignored; transient responses memory-only; safe Hungarian errors; geolocation explicit opt-in.
V21: missing map key → configuration state; separate browser/server keys; invalid token/network/limit/WebGL → safe distinct toast + retry; keyboard search/markers; responsive place panel.
V22: map host retains full panel width/height after vendor `.maplibregl-map` class; desktop/mobile browser geometry >0; CSS-layer precedence cannot collapse host.
V23: selected place shows only provider-backed rating/hours/relative price/contact; missing → Hungarian no-data; safe HTTP(S) links; no invented prices/current-open state; sample lookup exact name + ≤500m, name/city query + proximity; cancel stale lookup; metadata memory-only.
V24: default basemap keeps priority vector POI labels at city overview in both themes; map POI hit → named place selection + optional `onPlaceSelect`; custom point only on background; preserve feature coordinates; stable ids + existing-place reuse; map-place metadata match ≤100m; hover cursor + listeners disposed.
V25: protected trip planner → inclusive valid date range; active-date points only; explicit add from search or POI; same place ≤1/date; manual reorder/remove; range edits preserve overlap + confirm dropping populated dates; destination change preserves stops; reload restores saved snapshot.
V26: daily stops reorder via drag handle or keyboard; list + marker order match; stop expand or place select auto-loads shared details once/page; no match distinct from error.
V27: trip category filters match vector POI class/subclass in place; original sprites/labels; detail zoom when needed; Összes restores original rules; numbered stops + fit current day; POI add explicit; selected card shares details with daily list.
V28: plan read/write ! session owner; explicit save + version check; stale different snapshot → conflict; identical retry succeeds; save only place identity, coordinates, address, locality + calendar/order; live metadata memory-only.
V29: ∀ account → multiple trips; per-owner stable unique slug; create retry idempotent; version scoped to trip; additive migration preserves old plan + order; foreign slug → 404.
V30: trip cover lookup by name + proximity; Wikimedia Commons thumbnails from `thumb.wikimedia.org` & `upload.wikimedia.org`; credit + license visible; misses/errors → location pin; bounded destination cache; no paid API.
V31: optional lodging field suggests accommodation only, biased to destination; map pick visible before selection, temporarily forces lodging filter; versioned save/reload/replace/remove; mapped lodging → marker + focus; dev manual entry supports name + times without coordinates; daily stops independent; empty field keeps 8-day selector visible at 1440×900 & 390×844.
V32: new-trip destination selection displays canonical place label in field position; search reopens via change action; cancel preserves place; lodging field belongs to planner.
V33: trip metadata edited from list; planner edits lodging + daily stops; metadata save preserves slug, lodging & in-range stops; dropping populated dates requires confirmation.
V34: exact email request, rate-limited per account; one relationship per account pair; recipient-only accept; participant-only list/remove; acceptance appears for both; all registered accounts eligible.
V35: new companion request sends one React Email notification; retries/duplicates do not resend; delivery failure preserves request; inbox link resumes after login; VS Code starts local preview.
V36: owner invites accepted companions only; one invitation per trip + recipient; recipient-only accept/read; owner revoke or recipient decline/leave removes access; invite email once per creation; accepted recipient uses same card + read-only planner; trip companion count = accepted invitations; owner-only plan writes.
V37: trip card planner link includes trip name + day/program counts; separate owner badge opens trip invitation dialog; picker lists eligible companions, disabled when empty.
V38: Supabase avatar GET → missing for HTTP 404 or HTTP 400 + `NoSuchKey` + embedded 404; other failures propagate.
V39: category/camera/day changes → zero Places API requests; metadata → planner selection/expand or explorer load button; hidden map → lazy init + reuse.
V40: authenticated Geoapify proxy ! atomic shared rate + daily credit budget before dispatch; upstream 429 → shared cooldown; quota config fail closed; existing plans readable.
V41: Geoapify/OSM attribution visible; counters/logs exclude queries, positions & access keys; rollout via provider fixtures. Legacy Mapbox storage rights separate.
V42: owner-only stop files; ≤5 × 5 MiB per saved stop; reorder preserves files; saved stop removal deletes files atomically; download-only + no-store.
V43: optional per-stop local `arrivalTime` (`HH:mm`); sort each day ascending, untimed last, ties stable; numbered map markers match daily list order.
V44: `GET /api/trips/:slug` → saved trip + `attachmentStops` (`[]` if empty); trip `POST`/`PUT` → saved trip fields only.

## §T
id|status|task|cites
---|---|---|---
T1|x|backend schema/auth/mail/API + integration tests|V1,V2,V3,V4,V5,V6,V8,V9,I.auth,I.me,I.env
T2|x|frontend auth pages/proxy/dashboard + tests|V3,V5,V7,V8,I.web,I.auth,I.me
T3|x|Mailpit/E2E/CI/docs; verify; commit repos + pointers|V1,V2,V3,V4,V5,V6,V7,V8,V9,I.env
T4|x|auth form POST + hydration guard; SSR/browser regressions; leave uncommitted|V1,V10,I.web,I.auth
T5|x|confirm session; fresh protected-page/logout navigation; leave uncommitted|V1,V7,V11,I.web,I.auth
T6|x|split public/protected route groups; shared server guard; leave uncommitted|V1,V7,V12,I.web
T7|x|app-wide notifications + query/mutation/page errors + cross-navigation auth notices; leave uncommitted|V5,V11,V13,I.web
T8|x|specific auth errors in forms/toasts; backend error codes; leave uncommitted|V5,V14,I.auth,I.web
T9|x|remove duplicate inline form/dashboard notices; validation via toast; leave uncommitted|V5,V13,I.web
T10|x|automatic local services + migrations before backend; verify live auth; leave uncommitted|V1,V6,V15,I.env
T11|x|typed reusable Input + icons/floating labels/password toggle; auth integration; leave uncommitted|V10,V13,V16,I.web
T12|x|add original Csavargó logo asset; shared Brand + tab icon; leave uncommitted|V5,I.web
T13|x|KEMP-style protected sidebar + mobile dialog/theme/user/logout; leave uncommitted|V1,V7,V11,V12,V13,V17,I.web
T14|x|reusable map/search + protected explorer + tests/docs; leave uncommitted; real map/search verified; satellite requests returned provider 429|V12,V13,V16,V18,V19,V20,V21,I.map
T15|x|inline selected-place metadata + lazy sample matching; 68 tests + lint/types + live desktop/mobile; leave uncommitted|V5,V13,V20,V23,I.map
T16|x|native POI click selection before custom-point fallback; dedupe/enrich; 70 tests + lint/types + live browser; leave uncommitted|V19,V20,V23,V24,I.map
T17|x|trip planner destination + calendar range + daily map/list; 74 unit + 5 browser tests; leave uncommitted|V5,V12,V16,V17,V19,V20,V21,V24,V25,I.trip,I.map
T18|x|sortable daily stops + inline place details; 76 unit + 6 browser tests; leave uncommitted|V19,V23,V25,V26,I.trip,I.map
T19|x|trip category shortcuts + full catalog + selected place details; 81 unit + 6 browser tests; leave uncommitted|V19,V20,V21,V23,V25,V26,V27,I.trip,I.map
T20|x|account trip persistence + additive migration; reload/owner/conflict verified; leave uncommitted|V6,V12,V25,V28,I.trip
T21|x|trip list, creation and slug planner; legacy migration + multi-trip browser flow verified; leave uncommitted|V6,V12,V25,V28,V29,I.trip
T22|x|add companion requests + accepted list|V6,V12,V34,I.companions
T23|x|implement Mapbox request reduction, quota proxy, verification & rollout guide|V19,V20,V23,V27,V28,V39,V40,V41,I.map,I.map-search
T24|x|switch map rendering & search to MapLibre + Geoapify; preserve saved trips|V19,V20,V21,V22,V24,V27,V28,V39,V40,V41,I.map,I.map-search
T25|x|ticket icon + private program attachments|V25,V26,V28,V42,I.trip-attachments
T26|x|edit stop arrival times, persist with plan, renumber daily map|V25,V28,V43,I.trip

## §B
id|date|cause|fix
---|---|---|---
B1|2026-11-10|Prisma generation required DB env despite no connection|config fallback; runtime env mandatory; V8
B2|2026-11-10|React Email imports need direct React dependency under pnpm|declare react + types; V5
B3|2026-11-10|Prisma package default export points at types-only file|invoke CLI entry explicitly; V6
B4|2026-11-10|Better Auth cookie-free login skips foreign Origin rejection|explicit adapter origin guard; V4
B5|2026-11-10|reset token embedded in path survived query stripping|redact token path; V9
B6|2026-11-11|Playwright alert selector also matched Next route announcer|target exact Hungarian error text; V5
B7|2026-11-11|auth form default GET allowed pre-hydration submission; credentials entered URL/logs; API bypassed|POST + hydration guard; V10
B8|2026-11-12|root tasks started API without DB after reboot; auth limiter query failed|service startup dependency; V15
B9|2026-11-12|sidebar test matched hidden mobile profile as well as desktop profile|scope query to desktop sidebar; V17
B10|2026-11-12|resolved theme changed sidebar label/icon during first client render|hydration-safe theme snapshot; V17
B11|2026-11-12|profile avatar used 28px column while nav icons used 32px|shared icon slot aligns profile/avatar/text; V17
B12|2026-11-12|Mapbox SetStyleOptions requires font fields; theme reloaded style unnecessarily|configure on style.load + theme update; V19; typecheck
B13|2026-11-12|place-list test expected aria-hidden marker number in accessible name|query visible place name; V21
B14|2026-11-12|existing Next server mixed cached layout with rebuilt client chunks during smoke test|fresh build server on isolated port; zero hydration errors; V19
B15|2026-11-12|unlayered Mapbox CSS overrode Tailwind absolute positioning; map host collapsed to 0px|explicit full host dimensions + browser geometry regression; V22
B16|2026-11-12|full postal sample query suppressed exact POI suggestion|name + city/proximity; exact name + distance guard; V23
B17|2026-11-12|all map clicks invoked custom-point callback; basemap POIs never queried|POI hit-test before background handler; V24
B18|2026-11-12|undeclared transitive GeoJSON types + modulo on in-range longitude affected POI tests|runtime geometry validation + preserve in-range coordinates; V24
B19|2026-11-18|Commons thumbnail allowlist missed thumb.wikimedia.org|validate both Wikimedia image origins; V30
B20|2026-11-18|lodging row pushed final day outside desktop viewport|compact vertical day buttons + lodging padding; preserve viewport test; V31
B21|2026-11-18|moving card link to CTA removed name + counts from link content|keep card content in link + sibling owner badge; V37
B22|2026-11-18|generated lodging coordinates array passed directly to map point comparison|restore map tuple before comparison; V31
B23|2026-11-24|desktop sidebar stayed expanded after link selection due to hover/focus|collapse on navigation, restore hover/keyboard expansion; V17
B24|2026-11-24|live Supabase missing object returned HTTP 400 with embedded 404|normalize `NoSuchKey` envelope; V38
B25|2026-11-24|VS Code backend terminal waited behind separate prep task|run prep or follow active API inside backend terminal; V15
B26|2026-11-25|shared E2E signup bucket hid later trip flows behind 429|clear auth rate rows per test in dedicated single-worker DB; V4,V41
B27|2026-11-25|migration subprocess timed out under concurrent local builds|60s subprocess + 75s test budget; V6
B28|2026-11-25|same-query dedupe skipped clearing selected lodging|selected-value clear bypasses search dedupe; V20,V31
B29|2026-12-01|Turbopack failed to resolve MapLibre's default worker URL|bundle worker via explicit URL; Chromium GeoJSON regression; V19
B30|2026-12-01|orphaned local PostgreSQL child blocked cluster restart and API startup; trips returned 500|restart existing cluster and dev backend; verify PostgreSQL readiness, API health, and signed-in trips in Chrome; V15
B31|2026-12-01|category markers lacked visible labels and used city-only fallbacks; zoom clipped saved stops|label category markers, prefer specific names/addresses, fit active day on demand; V27
B32|2026-12-01|dark default style omitted POIs; detailed POI data starts at z14|OSM Bright default in both themes; city overview transit labels + empty trip starts at z14; V24
B33|2026-12-01|trip filters hid native icons and replaced them with separately fetched dots|filter native POI layers in place; keep sprites and restore default filters; V27,V39
B34|2026-12-01|daily stop opened with empty fields until a second click|load on expand, share per-page result, distinguish no match from errors; V26,V39
B35|2026-12-02|stop time test matched trigger and input by same label|distinct action and field names; V43
B36|2026-12-02|trip tests equated detail GET with write response after attachment metadata added|assert GET metadata separately; V44
