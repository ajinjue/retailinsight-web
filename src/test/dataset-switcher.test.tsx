import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  params: {} as Record<string, string>, select: vi.fn(), sending: false, newConversation: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useParams: () => mocks.params }));
vi.mock("@/hooks/use-analyst-controller", () => ({
  useAnalystController: () => ({ sending: mocks.sending, newConversation: mocks.newConversation }),
}));
vi.mock("@/hooks/use-active-dataset", () => ({
  useActiveDataset: () => ({
    readyDatasets: [{ id: "d1", name: "Store A" }, { id: "d2", name: "Store B" }],
    activeDataset: { id: "d1", name: "Store A" }, loading: false, error: null, selectDataset: mocks.select,
  }),
}));
// Render the Select as a native control so the change can be fired directly.
vi.mock("@/components/ui/select", () => ({
  Select: ({ children, onValueChange, disabled }: { children: ReactNode; onValueChange: (v: string) => void; disabled?: boolean }) =>
    <select aria-label="Active dataset" disabled={disabled} onChange={(e) => onValueChange(e.target.value)}>{children}</select>,
  SelectTrigger: () => null, SelectValue: () => null,
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: ReactNode }) => <option value={value}>{children}</option>,
}));
import { fireEvent } from "@testing-library/react";
import { DatasetSwitcher } from "@/components/layout/DatasetSwitcher";

afterEach(() => { cleanup(); mocks.select.mockReset(); mocks.newConversation.mockReset(); mocks.params = {}; mocks.sending = false; });

describe("3. dataset switcher inside a conversation", () => {
  it("starts a new conversation on the chosen dataset", () => {
    mocks.params = { conversationId: "c1" };
    render(<DatasetSwitcher />);
    fireEvent.change(screen.getByRole("combobox", { name: "Active dataset" }), { target: { value: "d2" } });
    expect(mocks.select).toHaveBeenCalledWith("d2");
    expect(mocks.newConversation).toHaveBeenCalledTimes(1);
  });
  it("only selects the dataset outside a conversation", () => {
    render(<DatasetSwitcher />);
    fireEvent.change(screen.getByRole("combobox", { name: "Active dataset" }), { target: { value: "d2" } });
    expect(mocks.select).toHaveBeenCalledWith("d2");
    expect(mocks.newConversation).not.toHaveBeenCalled();
  });
  it("is disabled while a question is running", () => {
    mocks.sending = true;
    render(<DatasetSwitcher />);
    expect((screen.getByRole("combobox", { name: "Active dataset" }) as HTMLSelectElement).disabled).toBe(true);
  });
});
