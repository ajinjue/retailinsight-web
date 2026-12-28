import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OverviewTab } from "@/components/data/OverviewTab";
import { VersionsTab } from "@/components/data/VersionsTab";

const versionState = vi.hoisted(() => ({
  data: [{ id: "v2", version_no: 2, kind: "prepared", status: "ready", row_count: 19883, column_count: 18 as number | null, created_at: "2026-12-21T10:00:00Z" }],
}));
const initialVersions = versionState.data;

vi.mock("@/hooks/use-dataset-api", () => ({
  useDatasetProfile: () => ({
    data: {
      version_id: "v2",
      profile: {
        row_count: 19883,
        column_count: 12,
        duplicate_rows: 1234,
        duplicate_pct: 6.2,
        source: { file_type: "csv" },
        columns: [],
        warnings: [],
      },
    },
    isPending: false,
    isError: false,
  }),
}));
vi.mock("@/hooks/use-prepare", () => ({ usePrepareSuggestions: () => ({ data: { steps: [] } }), usePrepareBusy: () => false }));
vi.mock("@/components/data/CleanDataCard", () => ({ CleanDataCard: () => null }));
vi.mock("@/hooks/use-datasets", () => ({
  useDatasetVersions: () => ({
    data: versionState.data,
    isPending: false,
    isError: false,
  }),
}));

vi.mock("@/hooks/use-switch-version", () => ({ useSwitchVersion: () => ({ isPending: false, isError: false }) }));

beforeEach(() => { versionState.data = initialVersions; });
afterEach(cleanup);

describe("dataset row counts", () => {
  it.each([
    ["en-CA", "19,883"],
    ["fr-CA", new Intl.NumberFormat("fr-CA").format(19883)],
  ])("formats Overview row counts in %s", (locale, expected) => {
    render(<OverviewTab datasetId="d" datasetName="Sales" access="owner" locale={locale} />);
    expect(screen.getByText("Rows", { exact: true }).nextElementSibling?.textContent).toBe(expected);
    expect(screen.getByText("Duplicate rows", { exact: true }).nextElementSibling?.textContent)
      .toBe(new Intl.NumberFormat(locale).format(1234));
  });

  it("formats Versions row and several-column counts in the business locale", () => {
    render(<VersionsTab datasetId="d" currentVersionNo={2} locale="en-CA" />);
    expect(screen.getByText("19,883 rows · 18 columns · 2026-12-21", { exact: true })).toBeInTheDocument();
  });

  it("uses the singular label for one column", () => {
    versionState.data = versionState.data.map((version) => ({ ...version, column_count: 1 }));
    render(<VersionsTab datasetId="d" currentVersionNo={2} locale="en-CA" />);
    expect(screen.getByText("19,883 rows · 1 column · 2026-12-21", { exact: true })).toBeInTheDocument();
  });

  it("shows an em dash instead of zero when the column count is missing", () => {
    versionState.data = versionState.data.map((version) => ({ ...version, column_count: null }));
    render(<VersionsTab datasetId="d" currentVersionNo={2} locale="en-CA" />);
    expect(screen.getByText("19,883 rows · — · 2026-12-21", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText(/0 columns/)).not.toBeInTheDocument();
  });
});

describe("Versions wording", () => {
  it("calls a prepared version updated and explains version retention", () => {
    render(<VersionsTab datasetId="d" currentVersionNo={2} locale="en-CA" />);
    expect(screen.getByText("updated", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText("prepared", { exact: true })).toBeNull();
    expect(screen.getByText("Cleaning creates a new version. Earlier versions are kept.", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText("Cleaning and enrichment create new versions (coming later).")).toBeNull();
  });
});
