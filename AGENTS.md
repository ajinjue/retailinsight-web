<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Landing page lives in src/routes/index.tsx; colors/fonts are tokens in src/styles.css (ink/accent palette, Fraunces + Inter Tight). Why: single design system.
- Per PRD Option A: Lovable owns frontend, sign-in and schema; the Python FastAPI backend is built elsewhere (Claude Code). Why: Lovable cannot host Python.
- Protected pages live under src/routes/_app/ (pathless, ssr:false, beforeLoad getUser → /sign-in?redirect). Why: session is in localStorage.
- App shell uses navy/teal/app-bg tokens in src/styles.css; landing keeps ink/accent until Phase 7. Why: user decision.
- Import Supabase only from src/lib/supabase.ts (re-exports the generated client). Why: one entry point.
- Business profile reads and writes live in a user-keyed Query hook, with shared Zod field validation; insert once and then update only editable fields. Why: keep ownership safe and the top bar consistent with confirmed saves.
- The app layout gives registered users onboarding until an own profile exists; guests use businessProfileQuery(userId, true) for the read-only demo profile, and profile read errors never count as missing profiles. Why: cover every first-sign-in destination without extra redirects.
- Currency and time-zone controls use fixed selection lists, with a validated browser time-zone default. Why: prevent free-text preference values.
- Content routes use a shared metadata helper for app-specific titles and descriptions; the landing keeps its own metadata. Why: keep page previews complete without changing landing content.
- Data section: dataset lists/versions read via supabase-js in src/hooks/use-datasets.ts; all dataset writes go through the API. Uploads use XMLHttpRequest in client.ts for real progress. API error messages are shown verbatim via ApiErrorNotice. Why: user rule, API owns these tables.
- Column suggestions are dropdown placeholders until explicitly drafted; confirmation counts use saved columns only. Why: selecting a suggestion must create a saveable change without implying it is already saved.
- Signed-in section navigation lives only in AppSidebar, persistent from md widths and in a sheet below md; TopBar retains identity, business and dataset controls, and both brand links lead home. Why: avoid duplicate menus while preserving mobile navigation.
- ActiveDatasetProvider shares the per-user dataset choice, persists it locally and defaults to the newest own ready dataset before the demo; opening a conversation selects its dataset. Why: keep TopBar and both Analyst routes in sync without trusting demo-first list order.
- Analyst conversations/messages use user-scoped read-only Supabase queries; all writes use the API client, with stable client_message_id values across fallback, polling and retries. Live and reopened answers share AnswerCard and AnswerResult: AI text stays plain and result text uses API display strings. Why: prevent duplicate charges, cross-user cache leaks, unsafe AI markup and browser-side analytics.
- Analyst pages use a full-width viewport-height shell; other pages retain max-w-6xl. Chart axis/date ticks and row-count separators live in analyst-chart-format.ts; display-table category pairing lives in analyst-display-groups.ts; raw values otherwise only position marks. Auto-scroll must distinguish reader movement from layout changes. Why: roomier chats without clipping, misleading values or untranslated group labels.
- Conversation rename/delete go through the API via useConversationActions; a delete 404 counts as success and the controller's forgetConversation clears the open run. Why: API owns conversation writes.
- The AI Analyst question length limit and its warning threshold live only in src/lib/question-limit.ts (counter, maxLength and Send checks). Why: one value for every limit check.
- Answer ratings are read from Supabase through AnswerRatingsContext (provided by the conversation view) and written only through the API; CSV files come from the API and the browser only downloads them. Why: the API owns feedback writes and the export format.
- Clean and Enrich share prepare rules (ticks, labels, request, errors) in src/lib/prepare.ts, with clean-step choices in src/lib/prepare-steps.ts and enrichment display rules in src/lib/enrich.ts; each tab sends only its own group, suggestions are cached per dataset version with no background refetch, and one prepare request runs at a time. Why: the API refuses a second prepare request.
- Saved Insights queries live in use-insights with user-keyed caches; lists select only JSON projections, details load one snapshot, and writes use the API. Read-only AnswerCard/AnswerResult reuse rendering and export only a surviving run. Why: retain saved answers without loading large lists or bypassing ownership.

- useSessionLifecycle owns identity cache teardown and verified guest expiry; only BackendConnectionCard redirects registered API unauthorized errors. Guest marker/preferences store non-identifying session tokens, and guest entry is click-only through TryDemoButton. Why: preserve valid sessions and prevent stale cross-user views.
