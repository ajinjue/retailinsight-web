# RetailInsight AI – App structure proposal (no code yet)

The landing page at / stays unchanged. Nothing below is built until you approve.

## 1. Route map

```text
PUBLIC
/                         Landing (existing, unchanged)
/sign-in                  Email + password, "Continue as guest" (anonymous)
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
/settings                 Account, guest upgrade, data deletion
```

Signed-out visitors to a protected page go to /sign-in and return afterwards. Signed-in visitors to /sign-in or /sign-up go to /dashboard.

## 2. Component structure

```text
AppLayout (protected shell)
├── AppSidebar      Dashboard, Data, AI Analyst, Insights, Business Profile, Settings
│                   deep navy, collapses to a drawer on mobile (360 px+)
├── TopBar          product name · active business · active dataset · AccountMenu
│   ├── BusinessSwitcher
│   ├── DatasetSwitcher
│   └── AccountMenu (email or "Guest", Settings, Sign out)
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
│   ├── layout/   AppLayout, AppSidebar, TopBar, AccountMenu, BusinessSwitcher, DatasetSwitcher
│   ├── states/   LoadingState, EmptyState, ErrorState, PageHeader, DevMockBadge
│   ├── auth/     SignInForm, SignUpForm, ForgotPasswordForm, ResetPasswordForm, GuestButton
│   ├── data/  analyst/  insights/  business-profile/  settings/  dashboard/
│   ├── charts/   ChartRenderer (Recharts from backend chart spec; Intl ticks only)
│   └── ui/       shadcn
├── hooks/        useSession, useDatasets, useDataset, useConversation, useInsights,
│                 useBusinessProfile, useSlowRequest (3 s flag)…
└── lib/
    ├── config.ts        API_BASE_URL, Supabase URL + publishable key
    ├── supabase.ts      single browser supabase-js client (re-exports/replaces
    │                    src/integrations/supabase/client.ts)
    └── api/
        ├── client.ts    only place that calls the backend; adds
        │                Authorization: Bearer <access token>; typed errors
        └── types.ts     generated from backend OpenAPI – never edited by me
```

## Technical details

- TanStack Start file routes; the protected layout is a pathless `_app` route whose beforeLoad checks the Supabase session. (Your project already uses `src/integrations/supabase/client.ts`; `src/lib/supabase.ts` will become the one entry point.)
- Data fetching via TanStack Query hooks in src/hooks; no metric calculation in the browser; AI text rendered as plain text only.
- Design tokens: the app shell uses white/neutral + navy + teal. The landing currently uses green/amber with Fraunces – see question 1.

## Questions

1. Landing uses deep green/amber and serif headings; the app brief says navy/teal. Should the app use navy/teal while the landing keeps its look, or should both match eventually?
2. What is the backend API_BASE_URL (local and deployed)? Until then I'd use a placeholder in config.ts.
3. Do you already have src/lib/api/types.ts from the OpenAPI schema? If not, should I add an empty stub for the generator to overwrite?
4. Is "active business" multiple businesses per user (needs a switcher) or one per user?
5. Should guest (anonymous) users see only demo rows, and can they upgrade to a full account from Settings?
6. Which backend endpoints exist for the first slice, so mock data (DEV MOCK) is limited to the rest?
7. Is email confirmation required on sign-up in your Supabase settings?
