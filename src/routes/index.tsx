import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@/lib/api/client";
import {
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  Cloud,
  Database,
  FileSpreadsheet,
  GitBranch,
  Heart,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wand2,
} from "lucide-react";
import { TryDemoButton } from "@/components/landing/TryDemoButton";
import { DEMO_ENDED_MESSAGE } from "@/lib/guest-session";
import { LandingAuthEntry } from "@/components/landing/LandingAuthEntry";
import { LandingCtaAuth } from "@/components/landing/LandingCtaAuth";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { demoEnded?: boolean } => search["demoEnded"] === true || search["demoEnded"] === "true" ? { demoEnded: true } : {},
  head: () => ({
    meta: [
      { title: "RetailInsight AI — Analytics for small & medium retailers" },
      {
        name: "description",
        content:
          "Upload your sales spreadsheet, confirm what your columns mean, and ask plain-language questions. Every number comes from a tested function.",
      },
      { property: "og:title", content: "RetailInsight AI — Analytics for small & medium retailers" },
      {
        property: "og:description",
        content: "Context-aware retail analytics with traceable, deterministic answers.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  { icon: Heart, title: "Profile your business", text: "Tell us what you sell, where and how. Context is saved once, not re-typed every chat." },
  { icon: FileSpreadsheet, title: "Upload CSV or Excel", text: "Originals are preserved and every upload becomes a tracked dataset version." },
  { icon: ShieldCheck, title: "Review data quality", text: "An automated profile flags gaps, duplicates and odd values before any analysis." },
  { icon: Wand2, title: "Clean & enrich", text: "Safe, reversible steps add net sales, margin, day of week and holiday flags." },
  { icon: MessageSquareText, title: "Ask in plain language", text: "“Which category grew fastest last quarter?” — answered with a chart and a short why." },
];

const principles = [
  ["Numbers before narrative", "Every metric and chart comes from an executed, tested analytical function."],
  ["Show the work", "See the function, columns, filters, date range and dataset version behind each result."],
  ["Context is structured", "Business details, dataset metadata and history are stored apart and retrieved deliberately."],
  ["Honest limitations", "Missing fields and unsupported questions are stated, never guessed."],
  ["Safe by default", "Isolated user data, protected credentials, and no model-generated code is ever run."],
  ["Bounded cost", "Every paid resource has a hard ceiling — not just an alert."],
];

const collaborators = [
  {
    icon: Heart,
    name: "Lovable",
    role: "Frontend, sign-in & schema",
    items: ["React web app & dashboards", "Guest demo & onboarding flow", "Sign-in and database schema with row-level security"],
    featured: true,
  },
  {
    icon: Terminal,
    name: "Claude Code",
    role: "Analytics backend",
    items: ["FastAPI + pandas engine", "10 analytical + 2 control tools", "Tests, fingerprints & evaluation harness"],
  },
  {
    icon: Brain,
    name: "Anthropic Claude",
    role: "Language & reasoning",
    items: ["Interprets the question", "Picks a tool from an allowlist", "Explains results — never calculates"],
  },
  {
    icon: Database,
    name: "Supabase",
    role: "Data & identity",
    items: ["Postgres with versioned datasets", "Auth and per-user isolation", "Ops telemetry SQL views"],
  },
  {
    icon: Cloud,
    name: "Render → Cloud Run",
    role: "Hosting",
    items: ["Render during development", "Google Cloud Run for the public demo", "Containerised, tag-based deploys"],
  },
  {
    icon: GitBranch,
    name: "GitHub Actions",
    role: "Quality gate",
    items: ["Lint, type-check & unit tests", "Security tests on every push", "Mocked evaluation smoke test"],
  },
];

const bars = [62, 48, 70, 55, 78, 92, 66];

function Index() {
  const { demoEnded } = Route.useSearch();
  useEffect(() => api.wake(), []);
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      {/* Nav */}
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-5">
          <a href="#top" className="flex min-w-0 shrink-0 items-center gap-2 text-ink-foreground">
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
              <BarChart3 className="size-4" />
            </span>
            <span className="font-display text-lg font-semibold">RetailInsight AI</span>
          </a>
          <nav className="hidden items-center gap-8 text-sm text-ink-muted lg:flex">
            <a href="#how" className="hover:text-ink-foreground">How it works</a>
            <a href="#principles" className="hover:text-ink-foreground">Principles</a>
            <a href="#stack" className="hover:text-ink-foreground">Built with</a>
          </nav>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-2 lg:ml-0">
            <TryDemoButton compact className="rounded-full border border-ink-border px-4 py-2 text-sm text-ink-foreground hover:bg-ink-foreground/10" />
            <LandingAuthEntry />
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="relative overflow-hidden bg-ink text-ink-foreground">
        <div className="grid-lines absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-14 px-6 pb-24 pt-36 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            {demoEnded ? <p role="status" className="mb-4 rounded-lg border border-ink-border p-3 text-sm">{DEMO_ENDED_MESSAGE}</p> : null}
            <p className="inline-flex items-center gap-2 rounded-full border border-ink-border px-3 py-1 font-mono text-xs uppercase tracking-widest text-accent">
              <Sparkles className="size-3.5" /> For small & medium retailers
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[1.05] font-semibold md:text-7xl">
              Your sales data,
              <br />
              <span className="italic text-accent">finally</span> talking back.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-muted">
              Turn your retail data into clear, traceable answers. Upload a spreadsheet, confirm what your columns mean, and ask questions in plain language. Every number comes from a tested function, not a guess.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <TryDemoButton className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-medium text-accent-foreground transition-transform hover:-translate-y-0.5" />
              <a
                href="#stack"
                className="inline-flex items-center gap-2 rounded-full border border-ink-border px-6 py-3 font-medium hover:bg-ink-foreground/10"
              >
                See how it's built
              </a>
            </div>
            <p className="mt-6 text-sm text-ink-muted">No sign-up · Synthetic store data · Free to try</p>
          </div>

          {/* Product mock */}
          <div className="relative">
            <div className="rounded-2xl border border-ink-border bg-ink-foreground/5 p-5 shadow-[var(--shadow-card)] backdrop-blur-md">
              <div className="flex items-center justify-between font-mono text-xs text-ink-muted">
                <span>northside_store_2026.csv · v3 <span className="ml-2 rounded border border-ink-border px-2 py-0.5">Example</span></span>
                <span className="rounded bg-accent/15 px-2 py-0.5 text-accent">quality 96%</span>
              </div>
              <div className="mt-4 rounded-xl bg-ink-foreground/5 p-4 text-sm">
                <span className="text-ink-muted">You asked</span>
                <p className="mt-1">Which weekday drives the most net sales this quarter?</p>
              </div>
              <div className="mt-4 rounded-xl border border-ink-border p-4">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs text-ink-muted">Net sales by weekday</p>
                    <p className="font-display text-3xl font-semibold">Saturday · $48.2k</p>
                  </div>
                  <span className="text-sm text-chart-2">+18% vs avg</span>
                </div>
                <div className="mt-5 flex h-32 items-end gap-2">
                  {bars.map((h, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <div
                        className={`w-full rounded-t-md ${i === 5 ? "bg-accent" : "bg-chart-2/50"}`}
                        style={{ height: `${h}%` }}
                      />
                      <span className="font-mono text-[10px] text-ink-muted">{"MTWTFSS"[i]}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-4 rounded-lg bg-ink-foreground/5 px-3 py-2 font-mono text-[11px] text-ink-muted">
                tool: sales_by_period · group: day_of_week · range: 2026-07-01 → 2026-09-30 · rows: 12,408
              </div>
            </div>
            <div className="absolute -bottom-6 -left-6 hidden items-center gap-2 rounded-xl bg-card px-4 py-3 text-sm text-card-foreground shadow-[var(--shadow-card)] md:flex">
              <CheckCircle2 className="size-4 text-primary" /> Grounded: every figure traced to source rows
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-12 md:grid-cols-4">
          {[
            ["12", "Allowlisted analysis tools"],
            ["0", "Lines of AI-generated code executed"],
            ["< 60s", "From demo to first answer"],
            ["100%", "Results with visible provenance"],
          ].map(([n, l]) => (
            <div key={l}>
              <p className="font-display text-4xl font-semibold text-primary">{n}</p>
              <p className="mt-1 text-sm text-muted-foreground">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-7xl px-6 py-24">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">How it works</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold md:text-5xl">
          From messy spreadsheet to clear answers in five steps.
        </h2>
        <ol className="mt-14 grid gap-4 md:grid-cols-5">
          {steps.map((s, i) => (
            <li key={s.title} className="group rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <s.icon className="size-5 text-primary" />
                <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
              </div>
              <h3 className="mt-8 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Principles */}
      <section id="principles" className="bg-secondary">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-24 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Product principles</p>
            <h2 className="mt-3 font-display text-4xl font-semibold">Not a chatbot wrapper.</h2>
            <p className="mt-4 text-muted-foreground">
              The language model reads your question and explains the result. A deterministic
              Python engine does the maths. You can always see which is which.
            </p>
          </div>
          <div className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
            {principles.map(([t, d]) => (
              <div key={t} className="bg-card p-6">
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Collaborators */}
      <section id="stack" className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Built with</p>
            <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold md:text-5xl">
              Lovable and its collaborators, each doing what it does best.
            </h2>
          </div>
          <p className="max-w-sm text-muted-foreground">
            Lovable builds the experience you see. Purpose-built tools handle the analytics,
            reasoning, hosting and quality checks behind it.
          </p>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {collaborators.map((c) => (
            <article
              key={c.name}
              className={`rounded-2xl border p-7 ${
                c.featured
                  ? "border-transparent bg-ink text-ink-foreground shadow-[var(--shadow-card)]"
                  : "border-border bg-card"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={`grid size-10 place-items-center rounded-xl ${c.featured ? "bg-accent text-accent-foreground" : "bg-secondary text-primary"}`}>
                  <c.icon className="size-5" />
                </span>
                <div>
                  <h3 className="font-display text-xl font-semibold">{c.name}</h3>
                  <p className={`text-xs ${c.featured ? "text-accent" : "text-muted-foreground"}`}>{c.role}</p>
                </div>
              </div>
              <ul className="mt-6 space-y-2.5 text-sm">
                {c.items.map((it) => (
                  <li key={it} className="flex gap-2">
                    <CheckCircle2 className={`mt-0.5 size-4 shrink-0 ${c.featured ? "text-accent" : "text-primary"}`} />
                    <span className={c.featured ? "text-ink-muted" : "text-muted-foreground"}>{it}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        {/* Flow diagram */}
        <div className="mt-10 rounded-2xl border border-border bg-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Request flow & trust boundary</p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            {[
              ["Browser", "Lovable app"],
              ["Auth", "Supabase"],
              ["API", "FastAPI on Cloud Run"],
              ["Reasoning", "Claude picks a tool"],
              ["Compute", "pandas function"],
              ["Answer", "chart + provenance"],
            ].map(([k, v], i, a) => (
              <div key={k} className="flex items-center gap-3">
                <div className={`rounded-xl px-4 py-2 ${i === 2 ? "bg-ink text-ink-foreground" : "bg-secondary"}`}>
                  <p className="font-mono text-[10px] uppercase opacity-70">{k}</p>
                  <p className="font-medium">{v}</p>
                </div>
                {i < a.length - 1 && <ArrowRight className="size-4 text-muted-foreground" />}
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Lock className="size-3.5" /> Secrets and model calls stay server-side; the browser never touches another user's data.
          </p>
        </div>
      </section>

      <section aria-labelledby="good-to-know" className="mx-auto max-w-7xl px-6 pb-16">
        <h2 id="good-to-know" className="font-display text-3xl font-semibold">Good to know</h2>
        <ul className="mt-6 grid gap-4 text-sm text-muted-foreground md:grid-cols-2">
          {["This is a portfolio demo. Please don't upload confidential or personal data.", "The guest demo uses synthetic data from an invented store.", "Questions are limited each day to keep the demo free.", "Guest chats and saved insights are deleted after about 48 hours.", "Answers cover past sales. The app doesn't make forecasts."].map(text => <li key={text} className="rounded-xl border border-border bg-card p-4">{text}</li>)}
        </ul>
      </section>

      {/* CTA */}
      <section id="cta" className="px-6 pb-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-ink px-8 py-16 text-center text-ink-foreground md:py-20">
          <div className="grid-lines absolute inset-0 opacity-40" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl font-display text-4xl font-semibold md:text-5xl">
              See what your store's numbers are <span className="italic text-accent">really</span> saying.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-ink-muted">
              Jump into the guest demo with a preloaded retail dataset — or create an account to upload your own.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <TryDemoButton className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-medium text-accent-foreground" />
              <LandingCtaAuth />
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 px-6 py-8 text-sm text-muted-foreground md:flex-row">
          <span>© 2026 RetailInsight AI · retailinsight-web</span>
          <span>A portfolio MVP in retail analytics engineering.</span>
        </div>
      </footer>
    </div>
  );
}
