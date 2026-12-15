// Daily Ledger calculation tests. Run: node --test tests/ledgerCalc.test.js
import assert from "node:assert/strict";
import { test } from "node:test";
import { partyFigures, runningLedger, sumMoney } from "../utils/ledgerCalc.js";

test("the example: deal 2,20,000, receive 50,000, expenses 10,000 + 5,000, receive 1,20,000", () => {
  const f = partyFigures({ deal: 220000, paymentsIn: 50000 + 120000, refunds: 0, expenses: 10000 + 5000 });
  assert.equal(f.received, 170000);
  assert.equal(f.balanceDue, 50000);
  assert.equal(f.expense, 15000);
  assert.equal(f.cashPosition, 155000);
  assert.equal(f.margin, 205000);
  assert.equal(f.marginLabel, "Expected margin"); // 50,000 still due
  assert.equal(f.advance, 0);
});

test("running ledger of the example, entry by entry", () => {
  const rows = runningLedger(220000, [
    { type: "PAYMENT_IN", amount: "50000.00" },
    { type: "EXPENSE", amount: "10000.00" },
    { type: "EXPENSE", amount: "5000.00" },
    { type: "PAYMENT_IN", amount: "120000.00" },
  ]);
  assert.deepEqual(rows.map((r) => [r.balance_due, r.cash_position]), [[170000, 50000], [170000, 40000], [170000, 35000], [50000, 155000]]);
});

test("no booking amount yet and money spent: my own money is invested", () => {
  const f = partyFigures({ deal: 100000, expenses: 30000 });
  assert.equal(f.received, 0);
  assert.equal(f.balanceDue, 100000);
  assert.equal(f.cashPosition, -30000);
  assert.equal(f.moneyInvested, 30000);
});

test("fully paid -> Final margin", () => {
  const f = partyFigures({ deal: 220000, paymentsIn: 220000, expenses: 15000 });
  assert.equal(f.balanceDue, 0);
  assert.equal(f.marginLabel, "Final margin");
  assert.equal(f.margin, 205000);
  assert.equal(f.settled, true);
});

test("overpayment shows as Advance / Credit, never a negative due", () => {
  const f = partyFigures({ deal: 100000, paymentsIn: 125000 });
  assert.equal(f.balanceDue, 0);
  assert.equal(f.advance, 25000);
  assert.equal(f.marginLabel, "Final margin");
});

test("a refund reduces received and brings the due back", () => {
  const f = partyFigures({ deal: 100000, paymentsIn: 125000, refunds: 25000, expenses: 10000 });
  assert.equal(f.received, 100000);
  assert.equal(f.balanceDue, 0);
  assert.equal(f.advance, 0);
  assert.equal(f.cashPosition, 90000);
  const rows = runningLedger(100000, [{ type: "PAYMENT_IN", amount: 125000 }, { type: "REFUND", amount: 25000 }]);
  assert.deepEqual(rows.map((r) => [r.balance_due, r.advance]), [[0, 25000], [0, 0]]);
});

test("money is added in paise, so decimals do not drift", () => {
  assert.equal(sumMoney(["0.10", "0.20", "1250.55"]), 1250.85);
  const f = partyFigures({ deal: "1000.10", paymentsIn: "0.10", expenses: "0.20" });
  assert.equal(f.balanceDue, 1000);
  assert.equal(f.cashPosition, -0.1);
});
