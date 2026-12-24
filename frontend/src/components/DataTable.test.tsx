import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { makeHaystacks } from "../lib/search";
import { DataTable, type TableColumn } from "./DataTable";

type Row = { id: number; name: string; city: string | null; value: number | null };

const columns: TableColumn<Row>[] = [
  { id: "name", header: "Name", sortValue: (r) => r.name, cell: (r) => r.name },
  { id: "city", header: "City", sortValue: (r) => r.city, cell: (r) => r.city ?? "" },
  {
    id: "value",
    header: "Value",
    sortValue: (r) => r.value,
    cell: (r) => (r.value === null ? "" : String(r.value)),
    align: "right",
  },
];

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

function renderTable(rows: Row[], start = "/things") {
  const onAdd = vi.fn();
  const hay = makeHaystacks(rows, (r) => [r.name, r.city]);
  render(
    <MemoryRouter initialEntries={[start]}>
      <Routes>
        <Route
          path="/things"
          element={
            <>
              <DataTable
                rows={rows}
                columns={columns}
                searchText={hay}
                defaultSort={{ id: "name", desc: false }}
                noun={{ one: "deal", many: "deals" }}
                rowHref={(r) => `/things/${r.id}`}
                rowLabel={(r) => r.name}
                onAdd={onAdd}
                onEdit={() => {}}
                onDelete={() => {}}
              />
              <Where />
            </>
          }
        />
        <Route path="/things/:id" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  return { onAdd };
}

const bodyNames = () =>
  within(screen.getAllByRole("rowgroup")[1])
    .getAllByRole("row")
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

const sample: Row[] = [
  { id: 1, name: "Bravo", city: "Zürich", value: 30 },
  { id: 2, name: "alpha", city: null, value: 10 },
  { id: 3, name: "Charlie", city: "Austin", value: null },
  { id: 4, name: "Delta", city: "", value: 20 },
];

describe("DataTable", () => {
  it("sorts by the default column at first", () => {
    renderTable(sample);
    expect(bodyNames()).toEqual(["alpha", "Bravo", "Charlie", "Delta"]);
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
  });

  it("sorts ascending then descending, with blanks last both ways", async () => {
    const user = userEvent.setup();
    renderTable(sample);
    await user.click(screen.getByRole("button", { name: "City" }));
    expect(bodyNames()).toEqual(["Charlie", "Bravo", "alpha", "Delta"]);
    expect(screen.getByRole("columnheader", { name: "City" })).toHaveAttribute("aria-sort", "ascending");
    await user.click(screen.getByRole("button", { name: "City" }));
    expect(bodyNames()).toEqual(["Bravo", "Charlie", "alpha", "Delta"]);
    expect(screen.getByRole("columnheader", { name: "City" })).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByTestId("where")).toHaveTextContent("sort=-city");

    await user.click(screen.getByRole("button", { name: "Value" }));
    expect(bodyNames()).toEqual(["alpha", "Delta", "Bravo", "Charlie"]);
    await user.click(screen.getByRole("button", { name: "Value" }));
    expect(bodyNames()).toEqual(["Bravo", "Delta", "alpha", "Charlie"]);
  });

  it("searches ignoring case and accents, and keeps the search in the address", async () => {
    const user = userEvent.setup();
    renderTable(sample);
    await user.type(screen.getByRole("searchbox", { name: "Search deals" }), "zurich");
    expect(bodyNames()).toEqual(["Bravo"]);
    expect(screen.getByText("1–1 of 1 deal")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("q=zurich");
  });

  it("says when nothing matches and clears the search", async () => {
    const user = userEvent.setup();
    renderTable(sample, "/things?q=acme");
    expect(screen.getByText('No deals match "acme".')).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(bodyNames()).toHaveLength(4);
  });

  it("shows 50 a page with the right count text", async () => {
    const user = userEvent.setup();
    const many: Row[] = Array.from({ length: 120 }, (_, i) => ({
      id: i + 1,
      name: `Deal ${String(i + 1).padStart(3, "0")}`,
      city: null,
      value: i,
    }));
    renderTable(many);
    expect(bodyNames()).toHaveLength(50);
    expect(screen.getByText("1–50 of 120 deals")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("51–100 of 120 deals")).toBeInTheDocument();
    expect(bodyNames()[0]).toBe("Deal 051");
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("101–120 of 120 deals")).toBeInTheDocument();
    expect(bodyNames()).toHaveLength(20);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.getByTestId("where")).toHaveTextContent("page=3");
  });

  it("shows the empty state with a way to add the first one", async () => {
    const user = userEvent.setup();
    const { onAdd } = renderTable([]);
    expect(screen.getByText("No deals yet. Add the first one.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onAdd).toHaveBeenCalledOnce();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("opens a row's record when the row is clicked", async () => {
    const user = userEvent.setup();
    renderTable(sample);
    await user.click(screen.getByRole("cell", { name: "Charlie" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/things/3");
  });
});
