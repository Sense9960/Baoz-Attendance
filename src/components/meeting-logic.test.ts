import { describe, expect, it } from "vitest";
import type { MeetingQueueItem, MyMeetingRequest } from "@/lib/presence-contract";
import {
  canShowMeetingButton,
  displayPosition,
  formatWait,
  isReasonTooLong,
  meetingErrorMessage,
  positionLabel,
  reasonCounter,
  removeQueueItem,
  removeRequest,
  requestForTarget,
  upsertRequest,
} from "./meeting-logic";

const NOW = new Date("2026-12-21T03:00:00.000Z");
const req = (targetId: string, position: number, reason: string | null = null): MyMeetingRequest => ({
  targetId,
  position,
  reason,
  reply: null,
  outcome: null,
  createdAt: "2026-12-21T02:00:00.000Z",
});

describe("canShowMeetingButton", () => {
  it("shows for another visible person", () => {
    expect(canShowMeetingButton({ userId: "b", status: "BUSY", hidden: false }, "me")).toBe(true);
    expect(canShowMeetingButton({ userId: "b", status: "AVAILABLE", hidden: false }, "me")).toBe(true);
  });
  it("hides for own card and hidden cards", () => {
    expect(canShowMeetingButton({ userId: "me", status: "BUSY", hidden: false }, "me")).toBe(false);
    expect(canShowMeetingButton({ userId: "b", status: null, hidden: true }, "me")).toBe(false);
    expect(canShowMeetingButton({ userId: "b", status: null, hidden: false }, "me")).toBe(false);
  });
});

describe("formatWait", () => {
  it("formats just now, minutes and hours", () => {
    expect(formatWait("2026-12-21T02:59:40.000Z", NOW)).toBe("vừa xin");
    expect(formatWait("2026-12-21T02:55:00.000Z", NOW)).toBe("5 phút");
    expect(formatWait("2026-12-21T01:55:00.000Z", NOW)).toBe("1 giờ 5 phút");
    expect(formatWait("2026-12-21T01:00:00.000Z", NOW)).toBe("2 giờ");
  });
  it("never goes negative and tolerates bad input", () => {
    expect(formatWait("2026-12-21T03:10:00.000Z", NOW)).toBe("vừa xin");
    expect(formatWait("nope", NOW)).toBe("");
  });
});

describe("position and reason", () => {
  it("builds the position label", () => {
    expect(positionLabel(1)).toBe("Bạn đang đứng đầu hàng chờ");
    expect(positionLabel(3)).toBe("Bạn đang thứ 3 trong hàng chờ");
  });
  it("hides the optimistic placeholder position", () => {
    expect(displayPosition({ position: 0 })).toBeNull();
    expect(displayPosition({ position: 2 })).toBe(2);
  });
  it("counts reason characters", () => {
    expect(reasonCounter("abc")).toBe("3/120");
    expect(isReasonTooLong("a".repeat(121))).toBe(true);
    expect(isReasonTooLong("a".repeat(120))).toBe(false);
  });
});

describe("request list helpers", () => {
  it("appends a new request with placeholder position", () => {
    const next = upsertRequest([req("a", 1)], "b", "hi", "2026-12-21T03:00:00.000Z");
    expect(next).toHaveLength(2);
    expect(requestForTarget(next, "b")).toMatchObject({ position: 0, reason: "hi" });
  });
  it("only changes the reason when already queued", () => {
    const next = upsertRequest([req("a", 2, "old")], "a", "new", "x");
    expect(next).toEqual([req("a", 2, "new")]);
  });
  it("removes a request", () => {
    expect(removeRequest([req("a", 1), req("b", 2)], "a")).toEqual([req("b", 2)]);
  });
  it("removes a queue item by id", () => {
    const item = (id: string): MeetingQueueItem => ({
      id,
      requesterId: id,
      requesterName: id,
      requesterTitle: null,
      reason: null,
      reply: null,
      createdAt: "x",
    });
    expect(removeQueueItem([item("1"), item("2")], "1").map((i) => i.id)).toEqual(["2"]);
  });
});

describe("meetingErrorMessage", () => {
  it("maps statuses", () => {
    expect(meetingErrorMessage(404)).toBe("Không xin gặp được người này.");
    expect(meetingErrorMessage(500)).toBe("Không thực hiện được. Thử lại.");
    expect(meetingErrorMessage(undefined)).toBe("Không thực hiện được. Thử lại.");
  });
});
