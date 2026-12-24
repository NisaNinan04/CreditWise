import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseLocalDate, summarizePayments } from "./paymentSummary.js";

const today = new Date(2026, 11, 24, 15, 30);

describe("summarizePayments", () => {
  it("counts only unpaid records due in the current local month", () => {
    const result = summarizePayments([
      { id: "dec-a", amount: 1200, dueDate: "2026-12-30", status: "Upcoming" },
      { id: "dec-b", amount: 800, dueDate: "2026-12-24", status: "Overdue" },
      { id: "dec-paid", amount: 9000, dueDate: "2026-12-20", status: "Paid" },
      { id: "jan", amount: 50000, dueDate: "2027-01-30", status: "Upcoming" }
    ], today);

    assert.equal(result.dueThisMonth.length, 2);
    assert.equal(result.dueThisMonthAmount, 2000);
  });

  it("counts and totals only unpaid past-due payments", () => {
    const result = summarizePayments([
      { id: "late-a", amount: 1500, dueDate: "2026-12-22", status: "Upcoming" },
      { id: "late-b", amount: 2500, dueDate: "2026-12-01", status: "Overdue" },
      { id: "paid-late", amount: 8000, dueDate: "2026-12-01", status: "Paid" }
    ], today);

    assert.equal(result.overdue.length, 2);
    assert.equal(result.overdueAmount, 4000);
  });

  it("sorts future payments by nearest date and keeps today's due out of the future list", () => {
    const result = summarizePayments([
      { id: "later", dueDate: "2027-01-12", status: "Upcoming" },
      { id: "today", dueDate: "2026-12-24", status: "Upcoming" },
      { id: "soon", dueDate: "2026-12-26", status: "Upcoming" }
    ], today);

    assert.deepEqual(result.upcoming.map(payment => payment.id), ["soon", "later"]);
    assert.equal(result.dueToday[0].id, "today");
    assert.equal(result.nearest.id, "today");
  });

  it("counts duplicate IDs once and handles empty or invalid dates safely", () => {
    const result = summarizePayments([
      { id: "same", amount: 10, dueDate: "2026-12-25", status: "Upcoming" },
      { id: "same", amount: 100, dueDate: "2026-12-25", status: "Upcoming" },
      { id: "bad-date", amount: 50, dueDate: "2026-02-31", status: "Upcoming" }
    ], today);

    assert.equal(result.records.length, 2);
    assert.equal(result.upcoming.length, 1);
    assert.equal(result.withoutDueDate.length, 1);
    assert.equal(summarizePayments([], today).nearest, null);
    assert.equal(parseLocalDate("2026-12-24").getDate(), 24);
    assert.equal(parseLocalDate("2026-02-31"), null);
  });
});
