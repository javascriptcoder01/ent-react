// Shared demo generator. Deterministic: every day of history has its own seeded random stream,
// so the same date always produces the same leads, clients, invoices and payments.
// Only used while DATA_SOURCE === "demo" (see hooks/useDashboardData.js).
import { CLIENT_SOURCES, EVENT_TYPES } from "@/utils/constants";
import { DAY_MS, addDays, fyStartYear, startOfDay, toISODate } from "../components/period";

// ---------- seeded random ----------
export function hashSeed(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

// mulberry32
export function createRng(seed) {
  let a = (typeof seed === "string" ? hashSeed(seed) : seed) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    weighted: (entries) => {
      const total = entries.reduce((s, [, w]) => s + w, 0);
      let r = next() * total;
      for (const [value, weight] of entries) {
        r -= weight;
        if (r <= 0) return value;
      }
      return entries[entries.length - 1][0];
    },
    shuffle: (list) => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

export const roundTo = (value, step) => Math.round(value / step) * step;
export const sumBy = (list, fn) => list.reduce((s, item) => s + (fn(item) || 0), 0);
export const countBy = (list, fn) => list.reduce((s, item) => s + (fn(item) ? 1 : 0), 0);
export const inRange = (time, range) => time !== null && time !== undefined && time >= range.from.getTime() && time <= range.to.getTime();

// ---------- reference data ----------
export const CITIES = ["Moradabad", "Bareilly", "Delhi", "Noida", "Lucknow", "Agra", "Dehradun"];
export const LABEL = {
  event: Object.fromEntries(EVENT_TYPES.map((o) => [o.value, o.label])),
  source: Object.fromEntries(CLIENT_SOURCES.map((o) => [o.value, o.label])),
  clientType: { individual: "Individual", corporate: "Corporate", "key-account": "Key Account" },
  status: { new: "New", in_progress: "In Progress", follow_up: "Follow-Up", closed_won: "Closed Won", closed_lost: "Closed Lost" },
};
export const STAGES = ["new", "in_progress", "follow_up", "closed_won"];
export const STAGE_PROBABILITY = { new: 0.1, in_progress: 0.3, follow_up: 0.5, closed_won: 1 };

// share = how many leads they get, skill = win-rate multiplier
export const SALES_TEAM = [
  { id: 101, name: "Aksh Saxena", share: 1.3, skill: 1.05 },
  { id: 102, name: "Priya Sharma", share: 1.2, skill: 1.15 },
  { id: 103, name: "Rahul Verma", share: 1.1, skill: 0.95 },
  { id: 104, name: "Neha Gupta", share: 1.0, skill: 1.1 },
  { id: 105, name: "Vikas Singh", share: 0.9, skill: 0.9 },
  { id: 106, name: "Anjali Mehra", share: 0.9, skill: 1.0 },
  { id: 107, name: "Rohit Agarwal", share: 0.8, skill: 1.2 },
  { id: 108, name: "Sana Khan", share: 0.8, skill: 0.85 },
];
export const MARKETING_TEAM = [
  { id: 201, name: "Kunal Bhatia" },
  { id: 202, name: "Isha Kapoor" },
  { id: 203, name: "Mohit Rana" },
];
export const personName = (id) => [...SALES_TEAM, ...MARKETING_TEAM].find((p) => p.id === id)?.name ?? "—";
export const firstName = (name) => String(name).split(" ")[0];

const EVENT_META = {
  wedding: { weight: 28, min: 300000, max: 2500000, people: [150, 800] },
  corporate: { weight: 20, min: 100000, max: 1200000, people: [40, 300] },
  travel: { weight: 16, min: 50000, max: 600000, people: [8, 60] },
  conference: { weight: 10, min: 200000, max: 1500000, people: [80, 500] },
  exhibition: { weight: 8, min: 150000, max: 1000000, people: [200, 2000] },
  concert: { weight: 6, min: 200000, max: 2000000, people: [500, 5000] },
  sports: { weight: 5, min: 100000, max: 800000, people: [100, 1500] },
  other: { weight: 7, min: 50000, max: 400000, people: [20, 200] },
};
const SOURCE_WEIGHTS = [["website", 24], ["referral", 22], ["social-media", 18], ["walk-in", 9], ["exhibition", 8], ["existing-client", 13], ["other", 6]];
const VENUES = ["Royal Banquet", "Shagun Lawns", "Grand Palace Hall", "Riverside Resort", "City Convention Centre", "Green Valley Farmhouse", "Sunrise Banquets", "Hotel Heritage Inn", "Lakeview Gardens", "Silver Oak Club"];
const TRAVEL_DESTINATIONS = ["Goa", "Manali", "Jaipur", "Rishikesh", "Udaipur", "Kerala", "Shimla", "Nainital"];
const FIRST = ["Rajesh", "Pooja", "Amit", "Sunita", "Manoj", "Kavita", "Sanjay", "Ritu", "Deepak", "Meena", "Arvind", "Shalini", "Naveen", "Asha", "Gaurav", "Nidhi"];
const LAST = ["Agarwal", "Sharma", "Gupta", "Verma", "Singh", "Khanna", "Rastogi", "Mishra", "Saxena", "Bansal", "Jain", "Chauhan", "Rawat", "Negi"];
const BRAND = ["Rohilkhand", "Awadh", "Himgiri", "Shivalik", "Ganga Valley", "Doon", "Brij", "Kashi", "Nilgiri", "Saraswati", "Ramganga", "Gomti"];
const CORP_SUFFIX = ["Exports", "Industries Pvt Ltd", "Traders", "Pharma Ltd", "Infotech", "Hospital", "Builders", "Foods", "Motors", "Textiles", "Public School", "Education Trust"];
const KEY_SUFFIX = ["Group", "Holdings", "Enterprises"];
export const LEAD_ROLES = ["Coordinator", "Venue Manager", "Logistics", "Hospitality", "Decor Lead"];

// Oct–Feb is wedding / event season
const SEASON = [1.25, 1.2, 1.0, 0.8, 0.75, 0.7, 0.8, 0.85, 0.95, 1.15, 1.3, 1.35];

// Monthly company target (₹) for a month, by FY
export function monthTarget(date) {
  const growth = 1 + 0.12 * (fyStartYear(date) - 2023);
  return roundTo(3800000 * SEASON[date.getMonth()] * growth, 100000);
}
export const TEAM_SHARE = Object.fromEntries(SALES_TEAM.map((p) => [p.id, p.share / sumBy(SALES_TEAM, (s) => s.share)]));

// ---------- the pool ----------
const cache = new Map();

/**
 * Leads, clients and invoices from 1 Apr three FYs ago up to `now`.
 * lead: { id, created_at, owner_id, client_id, client_name, client_type, city, event_type, source, priority, value,
 *         people, venue, event_date, stage (0..3 furthest stage), status, quoted_on, won_on, lost_on, followups, team: [{ user_id, role }] }
 * invoice: { invoice_no, lead_id, client_name, client_type, owner_id, event_type, kind, date, amount, due_date, paid_on }
 * Times are epoch ms; something that has not happened yet (by `now`) is null.
 */
export function getPool(now = new Date()) {
  const key = `${toISODate(now)}-${now.getHours()}`;
  if (cache.has(key)) return cache.get(key);

  const nowMs = now.getTime();
  const today = startOfDay(now);
  const first = new Date(fyStartYear(today) - 3, 3, 1);
  const totalDays = Math.round((today - first) / DAY_MS);
  const clients = [];
  const leads = [];
  const invoices = [];
  const happened = (t) => (t <= nowMs ? t : null);

  for (let d = 0; d <= totalDays; d++) {
    const day = addDays(first, d);
    const rng = createRng(`lead-day-${toISODate(day)}`);
    const growth = 0.7 + 0.3 * (d / totalDays);
    const rate = 1.7 * SEASON[day.getMonth()] * growth * (day.getDay() === 0 ? 0.4 : 1);
    const count = Math.floor(rate * (0.6 + rng.next() * 0.8) + rng.next());

    for (let n = 0; n < count; n++) {
      const isToday = d === totalDays;
      let created = day.getTime() + rng.int(9 * 60, 19 * 60) * 60000;
      if (isToday && created > nowMs) created = nowMs - rng.int(5, 240) * 60000;
      if (created < day.getTime()) continue; // too early in the morning for a lead today

      // client: 40% repeat business
      let client;
      if (clients.length > 20 && rng.chance(0.4)) client = clients[clients.length - 1 - Math.floor(rng.next() ** 2 * Math.min(clients.length, 600))];
      else {
        const type = rng.weighted([["individual", 50], ["corporate", 38], ["key-account", 12]]);
        const name =
          type === "individual" ? `${rng.pick(FIRST)} ${rng.pick(LAST)}` : `${rng.pick(BRAND)} ${type === "corporate" ? rng.pick(CORP_SUFFIX) : rng.pick(KEY_SUFFIX)}`;
        client = { id: 1001 + clients.length, name, type, city: rng.weighted(CITIES.map((c, i) => [c, i < 2 ? 3 : 2])), source: rng.weighted(SOURCE_WEIGHTS), created_at: created };
        clients.push(client);
      }

      const owner = rng.weighted(SALES_TEAM.map((p) => [p, p.share]));
      const eventType = rng.weighted(Object.entries(EVENT_META).map(([k, v]) => [k, v.weight]));
      const meta = EVENT_META[eventType];
      let value = meta.min * (meta.max / meta.min) ** (rng.next() ** 1.4);
      if (client.type === "key-account") value *= 1.25;
      value = Math.min(2500000, Math.max(50000, roundTo(value, 5000)));
      const age = (nowMs - created) / DAY_MS;

      // outcome and timeline
      let outcome = rng.weighted([["won", 0.25 * owner.skill], ["lost", 0.38], ["open", 0.37]]);
      let stage;
      let wonOn = null;
      let lostOn = null;
      const lostStage = rng.weighted([[0, 30], [1, 35], [2, 35]]);
      const decided = created + rng.int(6, 55) * DAY_MS + rng.int(0, 8) * 3600000;
      if (outcome === "won" && decided > nowMs) outcome = "open";
      if (outcome === "lost" && decided > nowMs) outcome = "open";
      if (outcome === "open" && age > 75) {
        outcome = "lost";
        lostOn = created + rng.int(60, 75) * DAY_MS;
      }
      if (outcome === "won") {
        stage = 3;
        wonOn = decided;
      } else if (outcome === "lost") {
        stage = lostStage;
        lostOn = lostOn ?? decided;
      } else if (age < 2) stage = 0;
      else if (age < 7) stage = rng.chance(0.5) ? 1 : 0;
      else if (age < 20) stage = rng.chance(0.5) ? 2 : 1;
      else stage = 2;

      const status = outcome === "won" ? "closed_won" : outcome === "lost" ? "closed_lost" : STAGES[stage];
      const decisionTime = wonOn ?? lostOn ?? nowMs;
      const quotedOn = stage >= 1 ? happened(Math.min(created + rng.int(1, 6) * DAY_MS, decisionTime)) : null;
      const eventDate = startOfDay(created + rng.int(20, 150) * DAY_MS).getTime();
      const city = rng.chance(0.8) ? client.city : rng.pick(CITIES);
      const venue = eventType === "travel" ? `${rng.pick(TRAVEL_DESTINATIONS)} tour` : rng.pick(VENUES);
      const teammates = rng.shuffle(SALES_TEAM.filter((p) => p.id !== owner.id)).slice(0, rng.int(1, 2));

      const lead = {
        id: leads.length + 1,
        created_at: created,
        owner_id: owner.id,
        client_id: client.id,
        client_name: client.name,
        client_type: client.type,
        city,
        event_type: eventType,
        source: client.source,
        priority: rng.weighted([["urgent", 10], ["high", 25], ["medium", 40], ["low", 25]]),
        value,
        people: rng.int(meta.people[0], meta.people[1]),
        venue,
        event_date: eventDate,
        stage,
        status,
        quoted_on: quotedOn,
        won_on: wonOn,
        lost_on: lostOn,
        followups: stage === 3 ? rng.int(3, 8) : outcome === "lost" ? lostStage + rng.int(0, 2) : [0, 1, 2][stage] + rng.int(0, stage + 1),
        team: teammates.map((p) => ({ user_id: p.id, role: rng.pick(LEAD_ROLES) })),
      };
      leads.push(lead);

      if (wonOn) {
        // 40% advance invoice on winning, balance invoice on the event date; a few payments run late
        const advance = roundTo(value * 0.4, 1000);
        const base = { lead_id: lead.id, client_name: client.name, client_type: client.type, owner_id: owner.id, event_type: eventType };
        invoices.push({ ...base, kind: "Advance", date: wonOn, amount: advance, due_date: wonOn + 7 * DAY_MS, paid_on: happened(wonOn + (rng.chance(0.95) ? rng.int(0, 6) : rng.int(20, 60)) * DAY_MS) });
        const balanceDate = eventDate + 10 * 3600000;
        if (balanceDate <= nowMs) {
          const delay = rng.chance(0.82) ? rng.int(0, 20) : rng.int(35, 140);
          invoices.push({ ...base, kind: "Balance", date: balanceDate, amount: value - advance, due_date: balanceDate + 15 * DAY_MS, paid_on: happened(balanceDate + delay * DAY_MS) });
        }
      }
    }
  }

  // invoice numbers run per FY in date order: INV/2627/0042
  invoices.sort((a, b) => a.date - b.date);
  const seq = {};
  for (const invoice of invoices) {
    const fy = fyStartYear(new Date(invoice.date));
    seq[fy] = (seq[fy] ?? 0) + 1;
    invoice.invoice_no = `INV/${String(fy).slice(2)}${String(fy + 1).slice(2)}/${String(seq[fy]).padStart(4, "0")}`;
  }

  const pool = { now: nowMs, today: today.getTime(), clients, leads, invoices };
  cache.clear();
  cache.set(key, pool);
  return pool;
}

// ---------- shared calculations (used by the three demo files) ----------

// status of a lead at a moment in time
export function isOpenAt(lead, time) {
  return lead.created_at <= time && !(lead.won_on && lead.won_on <= time) && !(lead.lost_on && lead.lost_on <= time);
}

// Funnel for a period: leads created OR closed (won / lost) in the range, and the furthest stage each reached.
// So "Closed Won" here = deals won in the period, the same number the revenue figures use.
export function funnel(leads, range) {
  const touched = leads.filter((l) => inRange(l.created_at, range) || inRange(l.won_on, range) || inRange(l.lost_on, range));
  const stages = STAGES.map((key, index) => {
    const reached = touched.filter((l) => l.stage >= index);
    return { key, label: LABEL.status[key], count: reached.length, value: sumBy(reached, (l) => l.value) };
  });
  const lostLeads = touched.filter((l) => l.status === "closed_lost");
  return { stages, lost: { key: "closed_lost", label: LABEL.status.closed_lost, count: lostLeads.length, value: sumBy(lostLeads, (l) => l.value) } };
}

// Upcoming events in the next `days` days (lost leads excluded)
export function upcomingEvents(leads, today, days = 30) {
  const end = today + days * DAY_MS;
  const statusLabel = (l) => (l.status === "closed_won" ? "confirmed" : l.status === "follow_up" ? "tentative" : "enquiry");
  return leads
    .filter((l) => l.status !== "closed_lost" && l.event_date >= today && l.event_date <= end)
    .sort((a, b) => a.event_date - b.event_date || b.value - a.value)
    .map((l) => ({
      lead_id: l.id,
      date: new Date(l.event_date).toISOString(),
      client: l.client_name,
      event_type: l.event_type,
      venue: l.venue,
      city: l.city,
      people: l.people,
      status: statusLabel(l),
      owner: personName(l.owner_id),
    }));
}

// Follow-ups planned for a day: open leads, deterministic per day
export function followupsFor(leads, day, rngKey, limit) {
  const rng = createRng(`${rngKey}-${toISODate(new Date(day))}`);
  const open = leads.filter((l) => isOpenAt(l, day) && l.stage >= 1);
  return rng
    .shuffle(open)
    .slice(0, limit)
    .map((l, i) => ({
      id: `L${l.id}-${toISODate(new Date(day))}`,
      type: "lead",
      ref_id: l.id,
      client: l.client_name,
      title: `${LABEL.event[l.event_type]} · ${l.city}`,
      time: new Date(day + (10 * 60 + i * 35 + rng.int(0, 20)) * 60000).toISOString(),
      owner: personName(l.owner_id),
      priority: l.priority,
    }))
    .sort((a, b) => a.time.localeCompare(b.time));
}

// 12 month keys ending with the current month
export function lastMonths(today, count = 12) {
  const date = new Date(today);
  return Array.from({ length: count }, (_, i) => new Date(date.getFullYear(), date.getMonth() - (count - 1 - i), 1));
}
