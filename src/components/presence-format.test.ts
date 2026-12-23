import { describe, expect, it } from "vitest";
import { formatTime, presenceSummary, timeToUntilIso } from "./presence-format";

describe("presence-format", () => {
  it("formats UTC time in Asia/Ho_Chi_Minh", () => {
    expect(formatTime("2026-12-22T03:15:00Z")).toBe("10:15");
  });

  it("uses today when the time is still ahead", () => {
    const now = new Date("2026-12-22T03:00:00Z"); // 10:00 VN
    expect(timeToUntilIso("11:00", now)).toBe("2026-12-22T04:00:00.000Z");
  });

  it("rolls to tomorrow when the time has passed", () => {
    const now = new Date("2026-12-22T05:00:00Z"); // 12:00 VN
    expect(timeToUntilIso("11:00", now)).toBe("2026-12-23T04:00:00.000Z");
  });
});

describe("presenceSummary", () => {
  it("shows the end time in Vietnam time", () => {
    expect(presenceSummary("BUSY", "2026-12-21T04:00:00.000Z")).toBe("Đang họp · tới 11:00");
  });
  it("says when there is no timer", () => {
    expect(presenceSummary("BUSY", null)).toBe("Đang họp · không hẹn giờ");
  });
});
