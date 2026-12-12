// Builds a one-line summary such as "Mon–Sat working, 2nd & 4th Saturday off"
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" };
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // week starts on Monday

const joinList = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} & ${items.at(-1)}` : items[0]);

export function summarizeWorkingDays(days) {
  const byDay = new Map(days.map((day) => [day.dayOfWeek, day]));

  // Group consecutive working days into ranges like "Mon–Sat"
  const runs = [];
  let run = [];
  for (const dow of WEEK_ORDER) {
    if (byDay.get(dow)?.isWorking) run.push(dow);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  if (!runs.length) return "No working days are set.";

  const ranges = runs.map((r) => (r.length > 2 ? `${SHORT[r[0]]}–${SHORT[r.at(-1)]}` : r.map((d) => SHORT[d]).join(", ")));

  const offRules = WEEK_ORDER.map((dow) => byDay.get(dow))
    .filter((day) => day?.isWorking && day.weekRule)
    .map((day) => `${joinList(day.weekRule.split(",").map((w) => ORDINAL[w]))} ${LONG[day.dayOfWeek]} off`);

  return [`${ranges.join(", ")} working`, ...offRules].join(", ");
}