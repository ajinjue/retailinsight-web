# Accessibility fixes
- [x] Darker teal, persistent auth/guest link underlines and one labelled keyboard scroll region per shared table.
- [x] Contrast regression tests and all 668 tests pass across 59 files; platform type check clean; 360 px/desktop auth and isolated Preview/Clean browser checks pass.
- [x] Production build passed.
- [ ] Live signed-in app pages cannot be checked: user-managed sessions are unavailable; isolated responses used.

# Columns role/type fix
- [x] Shared compatibility rule, safe confirmation, saved counts and cleaning guidance.
- [x] Compatibility/save/navigation regression tests and full suite; platform type check and production build pass.
- [x] Full lint run completed: repository-wide formatting errors remain; unrelated files left unchanged.
- [x] Isolated browser safe save, Overview/Clean focus and 360 px no-overflow checks.
- [ ] Live registered-owner save: unavailable because this project manages its own sessions; isolated browser/API responses used.

# Security review fixes
- [x] Verify session removal and app-only storage clean-up on all departure paths; failed and successful Leave demo checked in the browser.
- [x] Harden sign-in redirects and password-reset messages.
- [x] Pin CI actions/Bun and strengthen secret/import checks; safe and unsafe CI fixtures checked locally; .env unchanged.
- [x] Published headers inspected; middleware forwarding cannot be confirmed, so src/start.ts stays unchanged. Extra .env names reported; omit name restriction.
- [x] All 502 tests pass across 56 files, including the requested security cases; available browser flows pass.
- [x] Production build passed and the final platform type/build check is clean; no publishing.

# API rate-limit handling
- [x] Exact generated types, server messages, short countdowns and preserved typed questions; no automatic rate-limit retry.
- [x] All 470 tests pass across 52 files; the platform type/build check is clean.

# Business onboarding
- [x] Shared profile read/write hook and validation, with tests.
- [x] Two-step first-sign-in onboarding and editable Business Profile page.
- [x] Top-bar business name and registered-user access.
- [x] Verify available flows and provide manual test checklist (36 tests pass; signed-out desktop/mobile access checked).
- [ ] Real signed-in onboarding, profile save/readback, and signed-in phone layout: blocked because user-managed Supabase sessions cannot be supplied by the test tools; manual checks required.

# Landing page sign-in entry points
- [x] Top-bar "Sign in" / "Create account" and CTA "Create a free account", with client-only session check and tests.
- [x] "Go to dashboard" swap for signed-in registered users; 360 px and desktop layout checked in preview.
- [ ] Sign-in and sign-up with a real account from the landing page: manual check required.

# Data section
- [x] Fix individual and bulk suggested-role confirmation, unsaved labels and saved-only confirmation counts.
- [x] Data list (Sample first, owner-only delete), upload dialog with progress, detail tabs (Overview, Preview, Columns, Versions).
- [ ] Upload, column save and delete against the live API with a real account: manual check required.

# Signed-in navigation
- [x] Remove duplicate header links, link the sidebar brand home, and verify sidebar navigation without changing API or authentication behaviour (16 relevant tests pass; build OK).
- [x] Shared home-linked brand, section links, email and sign-out control, collapsed mobile menu, and dataset Back to Data link.
- [x] Verify header navigation actions and available regression tests; mobile landing and signed-out access remain unchanged.
- [ ] Check the signed-in header, mobile menu and dataset back link with a real account: no test session is available.

# AI Analyst workspace, part 1
- [x] Shared ready-dataset selection, conversation list/sheet, starter questions and keyboard composer.
- [x] Conversation creation on first send, streamed stages, stable-id JSON fallback, interruption recovery and saved-message reopening.
- [x] Plain-text answer/clarification/unsupported cards, required error copy, one automatic busy retry and refreshed daily usage.
- [x] Requested Vitest coverage plus isolated Chromium checks of first send, answer/anchor display, mobile sheet and 375 px overflow.
- [ ] Live registered-user streaming, fallback, limits and recovery against the real backend: manual checks required; browser verification used isolated mocked responses.

# AI Analyst workspace, part 2
- [x] Shared live/reopened result block with KPI, line, horizontal bar, donut, scatter and table rendering.
- [x] Display-string values, formatted data toggle, calculation details, version lookup, warning copy and disabled future actions.
- [x] Missing-data table fallback, empty state, negative zero line, outlier markers, screen-reader summaries and 1,000-point limits.
- [x] Thirteen focused Vitest cases and isolated Chromium checks for live/reopened results and 375 px controls.
- [ ] Verify every result shape against the live backend with a real account: manual check required; browser responses were isolated fixtures.

# AI Analyst layout and charts
- [x] Full-width viewport-height Analyst shell, compact header, growing composer, centred answers and persistent desktop conversation-list toggle.
- [x] Reader-aware question/answer scrolling, locale-aware calendar dates, compact fitted axis ticks, straight line segments and localized row counts.
- [x] Template explanation label plus focused Vitest coverage and isolated Chromium checks at 375, 768, 1280 and 1920 px; Dashboard retains its previous width.
- [ ] Verify the revised layout and charts with a real account and live API: manual check required; browser responses were isolated fixtures.

# Clean and Enrich data panels
- [x] Prepare calls, version badge on the dataset page and analysis header, Clean data card with suggestions, preview, apply and error handling.
- [x] Vitest coverage of ticks, wording, request body, errors and the card; isolated Chromium checks at 1280 and 360 px with sample responses.
- [x] Add the owner-only Enrich tab, holiday details, blocked-step links and group-specific preview/apply requests.
- [x] Show derived-column notes and read-only roles, localized preview row counts, and display-table group labels in answers; 256 tests and isolated 1280/360 px browser checks pass.
- [ ] Verify suggestions, preview and apply against the live backend with a real account: manual check required; applying uses one of the day's uploads.

# Money enrichment
- [x] Four Enrich money steps, guarded choices and dependency locks, previews and blocked guidance.
- [x] Confirmed derived roles, updated version labels and percentage chart/title wording.
- [x] 284 regression tests, clean type check and isolated browser verification at 1280 and 360 px.
- [ ] Live money preview/apply and source-role invalidation with a real account: user-managed sign-in is unavailable to the checker; manual verification required.

# Saved Insights
- [x] Answer saving, paginated list and read-only saved answer page; API-only writes.
- [x] Single-number CSV and corrected deletion notices with non-blocking counts.
- [x] Regression tests, isolated 1280/360 px phone and keyboard checks, and clean build.
- [ ] Live save/edit/pin/delete, CSV download and retention with a real account: user-managed sign-in is unavailable to the checker; manual checks required.

# Dashboard
- [x] Welcome, quick actions, getting started, business profile, datasets, recent conversations and recent insights from real reads; independent loading and errors.
- [x] Seven regression tests and isolated browser checks at 1280, 768 and 360 px with sample responses.
- [ ] Confirm the dashboard with a real account: user-managed sign-in is unavailable to the checker; manual check required.

# Dashboard data story
- [x] Separate fixed unit/tool display order from pinned/newest selection, using lightweight unit projections only.
- [x] Fixed-order regression coverage: all 356 tests pass; type check and production build are clean. Real-account browser verification remains unavailable as noted below.
- [x] Dataset-scoped light selection, chosen snapshots and shared version lookup.
- [x] Saved-only number/chart cards, honest labels and independent states; replace Recent insights.
- [x] Requested regression tests (337 passing), clean type check/build and isolated Chromium checks at 1280, 768 and 360 px.
- [ ] Verify the story with real saved insights: user-managed sign-in is unavailable to the checker; manual verification required.

# Phone dataset selector and dashboard number cards
- [x] Show one accessible selector at every width, preserving selection behaviour.
- [x] Fit exact dashboard KPI values and compact card ordering, grids and empty guidance.
- [x] All 344 regression tests and the platform type check pass; Chromium checks pass at 360, 768, 1280 and 1920 px with two, three and four cards, using isolated responses.
- [ ] Verify selection and saved cards with a real account: user-managed sign-in cannot be supplied by the checker; manual verification required.

# Shared chart value labels
- [x] Shared metric/unit labels for axes, tooltips and View data, without changing CSV or numbers.
- [x] Requested regression cases: all 370 tests pass, platform type check and production build clean; isolated real-renderer Chromium checks at 360/768/1280 px pass.
- [ ] Real signed-in Analyst, Insight and dashboard checks: user-managed sign-in cannot be supplied by the checker; manual verification required.

# Guest demo, part 1
- [x] Click-only shared demo entry, guest access and read-only demo profile.
- [x] Shared ended-session handling and identity cache hygiene; own dataset priority.
- [x] All 400 tests, platform type check and production build pass; live guest entry, reuse, dashboard/profile and phone sign-out verified. Simulated API expiry and restart verified in the browser.
- [ ] Actual scheduled 48-hour deletion/refresh expiry and live guest-to-registered sign-in: manual checks required; tested with isolated session events, not a real registered account.

# Guest demo, part 2
- [x] Session marker, confirmed API expiry and Settings-only registered redirect.
- [x] Guest notice, Leave demo confirmation, guest-only screens and account messages.
- [x] Friendly guest limits, disabled exhausted questions and supplied landing updates.
- [x] All 426 tests, clean platform type check and production build; live unpaid guest journey at 1280×1800 and 375×812/640, plus returning-marker redirects and landing notices.
- [ ] Actual 48-hour deletion and registered-user account creation/sign-in: require elapsed time and a real registered account; session transitions and sign-up responses covered by isolated tests.

# No one-bar charts
- [x] One shared two-row rule for bar, donut, line and unusual-value charts; one-row answers show their table, or text only in the dashboard story.
- [x] All 442 tests, type check and production build pass; Insight and dashboard checked in a guest demo at 1280 and 375 px with sample saved answers, no questions sent.

# Make an earlier dataset version current
- [x] Owner-only confirmation, API switch and shared preparation lock with refresh-safe buttons.
- [x] API next version number and dashboard source-version wording.
- [x] All 461 tests and isolated 360 px Versions switching pass; exact generated file verified.
- [x] Production build and the final platform type check pass; no publishing.
- [ ] Live registered-owner version switching: manual check required; browser verification used isolated responses with no live writes.
