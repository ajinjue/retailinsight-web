# RetailInsight AI – App structure proposal (no code yet)

The landing page at / stays unchanged. Nothing below is built until you approve.

## 1. Route map

```text
PUBLIC
/                         Landing (existing, unchanged)
/sign-in                  Email + password (guest sign-in comes in Phase 7)
/sign-up                  Create account
/forgot-password          Request reset email
/reset-password           Set new password (from email link)

PROTECTED (behind sign-in, inside the app layout)
/dashboard                Overview of active business + dataset
/data                     Dataset list + upload
/data/:datasetId          Dataset detail: profile, columns, cleaning, enrichment
/analyst                  AI Analyst – new conversation
/analyst/:conversationId  AI Analyst – existing conversation
/insights                 Saved insights + exports
/business-profile         Business profile form (direct write to business_profiles)
/settings                 Account details and sign out (deletion later, via backend)
```

Signed-out visitors to a protected page go to /sign-in and return afterwards. Signed-in visitors to /sign-in or /sign-up go to /dashboard.

## 2. Component structure

```text
AppLayout (protected shell)
├── AppSidebar      Dashboard, Data, AI Analyst, Insights, Business Profile, Settings
│                   deep navy, collapses to a drawer on mobile (360 px+)
├── TopBar          product name · business name · active dataset · AccountMenu
│   ├── DatasetSwitcher
│   └── AccountMenu (email, Settings, Sign out)
└── <page content>
    ├── PageHeader  title, description, actions slot
    └── page sections from src/components/<area>/

Shared states (used by every async view)
├── LoadingState    skeleton/spinner; switches to "Waking up the server…" after 3 s
├── EmptyState      icon, title, message, optional action
├── ErrorState      plain-text message from the API, Retry button
└── DevMockBadge    visible "DEV MOCK" label around any mock data
```

## 3. Folder structure

```text
src/
├── routes/
│   ├── index.tsx                      landing (existing)
│   ├── sign-in.tsx  sign-up.tsx  forgot-password.tsx  reset-password.tsx
│   ├── _app.tsx                       pathless protected layout (guard + AppLayout + <Outlet/>)
│   ├── _app/dashboard.tsx
│   ├── _app/data.index.tsx            /data
│   ├── _app/data.$datasetId.tsx
│   ├── _app/analyst.index.tsx         /analyst
│   ├── _app/analyst.$conversationId.tsx
│   ├── _app/insights.tsx
│   ├── _app/business-profile.tsx
│   └── _app/settings.tsx
├── components/
│   ├── layout/   AppLayout, AppSidebar, TopBar, AccountMenu, DatasetSwitcher
│   ├── states/   LoadingState, EmptyState, ErrorState, PageHeader, DevMockBadge
│   ├── auth/     SignInForm, SignUpForm, CheckEmailNotice, ForgotPasswordForm, ResetPasswordForm
│   ├── data/  analyst/  insights/  business-profile/  settings/  dashboard/
│   ├── charts/   ChartRenderer (Recharts from backend chart spec; Intl ticks only)
│   └── ui/       shadcn
├── hooks/        useSession, useDatasets, useDataset, useConversation, useInsights,
│                 useBusinessProfile, useSlowRequest (3 s flag)…
└── lib/
    ├── config.ts        API_BASE_URL = "http://localhost:8000" (only definition)
    ├── supabase.ts      re-exports src/integrations/supabase/client.ts (kept as generated)
    └── api/
        ├── client.ts    only place that calls the backend; adds
        │                Authorization: Bearer <access token>; typed errors
        └── types.ts     comment only: generated from OpenAPI in Phase 2, do not edit
```

## Technical details

- TanStack Start file routes; the protected layout is a pathless `_app` route whose beforeLoad checks the Supabase session. (Your project already uses `src/integrations/supabase/client.ts`; `src/lib/supabase.ts` will become the one entry point.)
- Data fetching via TanStack Query hooks in src/hooks; no metric calculation in the browser; AI text rendered as plain text only.
- Design tokens: the app shell uses white/neutral + navy + teal. The landing currently uses green/amber with Fraunces – see question 1.

## Decisions from your answers

- App uses navy/teal now; landing keeps its look until Phase 7.
- One business per user: top bar shows its name, no business switcher.
- No guest mode, no mock data in this phase; placeholder pages use EmptyState.
- Email confirmation required: after sign-up show "Check your email to confirm your account" (emailRedirectTo = current origin); sign-in shows a clear message when the email is unconfirmed.
- No database tables are created.

## Build now: step 1.2 only

1. Navy/teal design tokens for the app (landing untouched).
2. src/lib/config.ts, src/lib/supabase.ts, src/lib/api/types.ts (comment only).
3. Shared states: LoadingState (with 3 s "Waking up the server…"), EmptyState, ErrorState, PageHeader.
4. AppLayout with sidebar (mobile drawer), top bar, account menu with sign out.
5. Sign-up, check-email screen, sign-in, forgot password, reset password.
6. Protected layout redirecting to /sign-in and back.
7. Placeholder pages for all eight protected routes using EmptyState.
8. Finish with a manual test checklist for you.

Note: the build guide upload only parsed its first 50 pages; later steps (1.3 onward) I'll take from your prompts.
