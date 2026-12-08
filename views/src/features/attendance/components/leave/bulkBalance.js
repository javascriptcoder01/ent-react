// Bulk opening balance ka hisaab
export const MODES = { SET: "set", ADD: "add" };

const round = (value) => Math.round(value * 100) / 100;

// "set": closing ko X banane wala farak; "add": X hi change hai
export const changeFor = (mode, days, current) => (mode === MODES.SET ? round(days - current) : days);

export function planRow(mode, days, row, code) {
  const current = Number(row.balances[code]?.closing ?? 0);
  const change = changeFor(mode, days, current);
  const next = round(current + change);
  let skip = null;
  if (change === 0) skip = "pehle se itna hai";
  else if (next < 0) skip = "balance 0 se neeche nahi ja sakta";
  return { empId: row.empId, name: row.name, current, change, next, skip };
}

export function daysError(mode, text) {
  const days = Number(text);
  if (text === "" || !Number.isInteger(days * 2) || Math.abs(days) > 999) return "Din 0.5 ke step mein likhein (999 tak)";
  if (mode === MODES.SET && days < 0) return "Balance 0 se kam nahi ho sakta";
  if (mode === MODES.ADD && days === 0) return "Add days 0 nahi ho sakta";
  return "";
}
