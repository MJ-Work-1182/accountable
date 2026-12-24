import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addDaysTo,
  daysFrom,
  formatDate,
  formatMoment,
  formatShortDate,
  formatTime,
  localDateOf,
  toPlainDate,
} from "./dates";

// West of UTC, where reading "2026-12-22" as UTC midnight would show 21 Dec.
const savedTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "America/Los_Angeles";
});
afterAll(() => {
  process.env.TZ = savedTz;
});

describe("formatDate", () => {
  it("reads 22 Dec 2026", () => {
    expect(formatDate("2026-12-22")).toBe("22 Dec 2026");
    expect(formatDate("2026-01-05")).toBe("5 Jan 2026");
  });

  it("doesn't shift a plain date a day west of UTC", () => {
    expect(new Date("2026-12-22").getDate()).toBe(21); // the trap it avoids
    expect(formatDate("2026-12-22")).toBe("22 Dec 2026");
    expect(formatDate("2027-01-01")).toBe("1 Jan 2027");
  });

  it("is blank for nothing", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("")).toBe("");
  });
});

describe("formatShortDate", () => {
  it("drops the year in the current year", () => {
    expect(formatShortDate("2026-12-24", "2026-12-22")).toBe("24 Dec");
  });

  it("keeps the year in another year", () => {
    expect(formatShortDate("2027-01-09", "2026-12-22")).toBe("9 Jan 2027");
    expect(formatShortDate("2025-11-30", "2026-12-22")).toBe("30 Nov 2025");
  });
});

describe("times", () => {
  it("shows 14:05 in local time", () => {
    // 22:05 UTC is 14:05 in Los Angeles in winter.
    expect(formatTime("2026-12-22T22:05:00Z")).toBe("14:05");
  });

  it("uses the local date of a moment near midnight", () => {
    // 07:30 UTC on the 23rd is still the evening of the 22nd in Los Angeles.
    expect(localDateOf("2026-12-23T07:30:00Z")).toBe("2026-12-22");
    expect(formatMoment("2026-12-23T07:30:00Z", "2026-12-22")).toBe("Today 23:30");
    expect(formatMoment("2026-12-22T07:30:00Z", "2026-12-22")).toBe("Yesterday 23:30");
    expect(formatMoment("2026-12-20T18:00:00Z", "2026-12-22")).toBe("20 Dec 10:00");
  });
});

describe("date arithmetic", () => {
  it("adds days across month and year ends", () => {
    expect(addDaysTo("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysTo("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("counts whole days", () => {
    expect(daysFrom("2026-12-22", "2026-12-29")).toBe(7);
    expect(daysFrom("2026-12-22", "2026-12-21")).toBe(-1);
  });

  it("writes a local date as YYYY-MM-DD", () => {
    expect(toPlainDate(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
});
