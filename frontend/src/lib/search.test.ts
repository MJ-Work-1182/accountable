import { describe, expect, it } from "vitest";
import { fold, makeHaystacks, search } from "./search";

type Row = { name: string; organization: string | null; email: string | null };

const rows: Row[] = [
  { name: "José Fernández", organization: "Northwind Traders", email: "jose@northwind.example" },
  { name: "Ana Souza", organization: "Cedar Valley Health", email: null },
  { name: "Zoë Müller", organization: null, email: "zoe@mail.example" },
];
const hay = makeHaystacks(rows, (r) => [r.name, r.organization, r.email]);
const names = (found: Row[]) => found.map((r) => r.name);

describe("search", () => {
  it("ignores case", () => {
    expect(names(search(rows, "ANA", hay))).toEqual(["Ana Souza"]);
  });

  it("ignores accents both ways", () => {
    expect(names(search(rows, "jose fernandez", hay))).toEqual(["José Fernández"]);
    expect(names(search(rows, "Zoë", hay))).toEqual(["Zoë Müller"]);
    expect(names(search(rows, "muller", hay))).toEqual(["Zoë Müller"]);
  });

  it("looks across text columns and linked names", () => {
    expect(names(search(rows, "cedar", hay))).toEqual(["Ana Souza"]);
    expect(names(search(rows, "mail.example", hay))).toEqual(["Zoë Müller"]);
  });

  it("needs every word, in any order and column", () => {
    expect(names(search(rows, "northwind jose", hay))).toEqual(["José Fernández"]);
    expect(names(search(rows, "northwind ana", hay))).toEqual([]);
  });

  it("returns everything for an empty query", () => {
    expect(search(rows, "   ", hay)).toHaveLength(3);
  });

  it("doesn't match across the gap between two columns", () => {
    expect(names(search(rows, "souza cedar", hay))).toEqual(["Ana Souza"]);
    expect(names(search(rows, "souzacedar", hay))).toEqual([]);
  });

  it("folds text", () => {
    expect(fold("  Ça Va  ")).toBe("ca va");
  });
});
