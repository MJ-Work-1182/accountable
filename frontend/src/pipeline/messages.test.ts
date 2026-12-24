import { describe, expect, it } from "vitest";
import { TODAY } from "../test/boardAndFormFixtures";
import { closedMessage } from "./messages";

describe("closedMessage (P8)", () => {
  it("says nothing for a move between open stages", () => {
    expect(closedMessage({ stage: "proposal", probability: 50 }, TODAY)).toBeNull();
    expect(closedMessage({}, TODAY)).toBeNull();
  });

  it("names the stage, the close date and the probability", () => {
    expect(closedMessage({ stage: "won", probability: 100, close_date: TODAY }, TODAY)).toBe(
      "Marked as Won. Close date set to today, probability 100%.",
    );
    expect(closedMessage({ stage: "lost", close_date: "2026-12-01" }, TODAY)).toBe(
      "Marked as Lost. Close date set to 2026-12-01.",
    );
  });

  it("starts the detail with a capital, and leaves it out when nothing else changed", () => {
    expect(closedMessage({ stage: "lost", probability: 0 }, TODAY)).toBe("Marked as Lost. Probability 0%.");
    expect(closedMessage({ stage: "won" }, TODAY)).toBe("Marked as Won.");
  });
});
