// Calculations for the bulk opening balance
export const MODES = { SET: "set", ADD: "add" };

const round = (value) => Math.round(value * 100) / 100;

// "set": the difference needed to make the closing balance X; "add": X itself is the change
export const changeFor = (mode, days, current) => (mode === MODES.SET ? round(days - current) : days);

export function planRow(mode, days, row, code) {
  const current = Number(row.balances[code]?.closing ?? 0);
  const change = changeFor(mode, days, current);
  const next = round(current + change);
  let skip = null;
  if (change === 0) skip = "No change (already at this balance)";
  else if (next < 0) skip = "Balance cannot go below 0";
  return { empId: row.empId, name: row.name, current, change, next, skip };
}

export function daysError(mode, text) {
  const days = Number(text);
  if (text === "" || !Number.isInteger(days * 2) || Math.abs(days) > 999) return "Enter days in steps of 0.5 (up to 999).";
  if (mode === MODES.SET && days < 0) return "Balance cannot be less than 0.";
  if (mode === MODES.ADD && days === 0) return "Days to add cannot be 0.";
  return "";
}