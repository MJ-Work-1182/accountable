import { describe, expect, it } from "vitest";
import { greeting, summaryParts, summaryText } from "./greeting";

describe("greeting", () => {
  it("says morning, afternoon and evening", () => {
    expect(greeting(0)).toBe("Good morning.");
    expect(greeting(11)).toBe("Good morning.");
    expect(greeting(12)).toBe("Good afternoon.");
    expect(greeting(17)).toBe("Good afternoon.");
    expect(greeting(18)).toBe("Good evening.");
    expect(greeting(23)).toBe("Good evening.");
  });
});

describe("summary", () => {
  it("says nothing is overdue", () => {
    expect(summaryText(0, 0)).toBe("Nothing overdue. Here's where sales stand.");
    expect(summaryParts(0, 0)).toEqual([{ text: "Nothing overdue. Here's where sales stand.", alert: false }]);
  });

  it("names overdue follow-ups and late deals", () => {
    expect(summaryText(6, 4)).toBe("6 follow-ups overdue and 4 deals running late.");
    expect(
      summaryParts(6, 4)
        .filter((p) => p.alert)
        .map((p) => p.text),
    ).toEqual(["6 follow-ups overdue", "4 deals running late."]);
  });

  it("uses the singular and leaves out a zero", () => {
    expect(summaryText(1, 0)).toBe("1 follow-up overdue.");
    expect(summaryText(0, 1)).toBe("1 deal running late.");
  });
});
