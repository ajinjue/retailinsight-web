import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ResultTable } from "@/components/analyst/ResultTable";

afterEach(cleanup);
it("renders HTML in result table cells and column headings as plain text", () => {
  const cell = "<img src=x onerror=alert(1)>";
  const heading = "<script>alert(1)</script>";
  const { container } = render(<ResultTable table={{ columns: ["category"], rows: [[cell]] }} headings={[heading]} />);
  expect(screen.getByRole("cell", { name: cell })).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: heading })).toBeInTheDocument();
  expect(container.querySelector("img,script")).toBeNull();
});