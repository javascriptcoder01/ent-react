// ================= Daily Ledger calculations =================
// The ONE place where ledger figures are derived from the entries (voided entries are never passed in).
// Money is added up in paise (integers) so 0.1 + 0.2 style float errors cannot creep in.
//
//   received      = payments in - refunds            (a booking amount is a payment-in entry)
//   balance due   = deal amount - received           (never negative; an overpayment is "advance")
//   expense       = sum of expenses
//   cash position = received - expense               (negative = my own money is invested)
//   margin        = deal amount - expense            ("Final margin" once nothing is due, else "Expected margin")

const toPaise = (value) => Math.round((Number(value) || 0) * 100);
const toRupees = (paise) => paise / 100;

/**
 * Figures of one party from its totals.
 * @param {{ deal?: number|string, paymentsIn?: number|string, refunds?: number|string, expenses?: number|string }} totals
 */
export function partyFigures({ deal = 0, paymentsIn = 0, refunds = 0, expenses = 0 } = {}) {
  const dealP = toPaise(deal);
  const receivedP = toPaise(paymentsIn) - toPaise(refunds);
  const expenseP = toPaise(expenses);
  const dueP = dealP - receivedP;
  const settled = dueP <= 0;
  return {
    deal: toRupees(dealP),
    received: toRupees(receivedP),
    balanceDue: toRupees(Math.max(0, dueP)),
    advance: toRupees(Math.max(0, -dueP)), // "Advance / Credit" when the party paid more than the deal
    expense: toRupees(expenseP),
    cashPosition: toRupees(receivedP - expenseP),
    moneyInvested: toRupees(Math.max(0, expenseP - receivedP)), // my own money in this party right now
    margin: toRupees(dealP - expenseP),
    marginLabel: settled ? "Final margin" : "Expected margin",
    settled,
  };
}

/** Effect of one entry on the party's balance due and cash position (for running balances) */
export function entryEffect(type, amount) {
  const p = toPaise(amount);
  if (type === "PAYMENT_IN") return { dueP: -p, cashP: p };
  if (type === "REFUND") return { dueP: p, cashP: -p };
  return { dueP: 0, cashP: -p }; // EXPENSE: costs me money, does not change what the party owes
}

/**
 * Date-wise ledger of one party with running balances.
 * entries must be non-voided and sorted (entry_date, id). Returns rows with balance_due / advance / cash_position after each entry.
 */
export function runningLedger(deal, entries) {
  let dueP = toPaise(deal);
  let cashP = 0;
  return entries.map((entry) => {
    const effect = entryEffect(entry.type, entry.amount);
    dueP += effect.dueP;
    cashP += effect.cashP;
    return { ...entry, balance_due: toRupees(Math.max(0, dueP)), advance: toRupees(Math.max(0, -dueP)), cash_position: toRupees(cashP) };
  });
}

/** Sum of a list of money values, in rupees, without float drift */
export const sumMoney = (values) => toRupees(values.reduce((total, v) => total + toPaise(v), 0));
