const toOptions = (pairs) => pairs.map(([value, label]) => ({ value, label }));

export const CLIENT_TYPES = toOptions([["individual", "Individual"], ["corporate", "Corporate"], ["key-account", "Key Account"]]);
export const CLIENT_CATEGORIES = toOptions([["event", "Event Management"], ["tour", "Tour Management"], ["both", "Both"]]);
export const CLIENT_SOURCES = toOptions([["website", "Website"], ["referral", "Referral"], ["social-media", "Social Media"], ["walk-in", "Walk-in"], ["exhibition", "Exhibition"], ["existing-client", "Existing Client"], ["other", "Other"]]);
export const CLIENT_STATUSES = toOptions([["prospect", "Prospect"], ["active", "Active"], ["inactive", "Inactive"], ["blacklisted", "Blacklisted"]]);
export const CLIENT_PRIORITIES = toOptions([["vip", "VIP"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]]);
export const CONTACT_METHODS = toOptions([["phone", "Phone"], ["email", "Email"], ["whatsapp", "WhatsApp"], ["in-person", "In Person"]]);
export const CONTACT_TIMES = toOptions([["morning", "Morning (9AM-12PM)"], ["afternoon", "Afternoon (12PM-4PM)"], ["evening", "Evening (4PM-7PM)"]]);

export const EVENT_TYPES = toOptions([["corporate", "Corporate"], ["travel", "Travel"], ["wedding", "Wedding"], ["conference", "Conference"], ["exhibition", "Exhibition"], ["concert", "Concert"], ["sports", "Sports"], ["other", "Other"]]);
export const LEAD_SOURCES = toOptions([["website", "Website"], ["call", "Call"], ["social_media", "Social Media"], ["email", "Email"], ["referral", "Referral"], ["walk_in", "Walk-In"], ["other", "Other"]]);
export const LEAD_STATUSES = toOptions([["new", "New"], ["in_progress", "In Progress"], ["follow_up", "Follow-Up"], ["closed_won", "Closed Won"], ["closed_lost", "Closed Lost"]]);
// Must match the ENUM on the Lead model (it has no "vip")
export const LEAD_PRIORITIES = toOptions([["urgent", "Urgent"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]]);

export const INTERACTION_TYPES = toOptions([["phone", "Phone Call"], ["email", "Email"], ["meeting", "Meeting"], ["site-visit", "Site Visit"]]);
export const OUTCOMES = toOptions([["Positive", "Positive"], ["Neutral", "Neutral"], ["Negative", "Negative"]]);
export const FOLLOWUP_STATUSES = toOptions([["Pending", "Pending"], ["In Progress", "In Progress"], ["Completed", "Completed"], ["Closed", "Closed"]]);
export const DOCUMENT_TYPES = toOptions([["Contract", "Contract"], ["Invoice", "Invoice"], ["Proposal", "Proposal"], ["Other", "Other"]]);
export const FOLLOWUP_RANGES = toOptions([["today", "Today"], ["week", "This Week"], ["month", "This Month"]]);
export const TEAM_CATEGORIES = toOptions([["Event", "Event"], ["Tour", "Tour"]]);

export const STATUS_TONES = { prospect: "info", active: "success", inactive: "neutral", blacklisted: "danger" };
export const PRIORITY_TONES = { vip: "danger", urgent: "primary", high: "danger", medium: "warning", low: "success" };
export const LEAD_STATUS_TONES = { new: "info", in_progress: "primary", follow_up: "warning", closed_won: "success", closed_lost: "danger" };
export const OUTCOME_TONES = { positive: "success", neutral: "info", negative: "danger" };
export const FOLLOWUP_COLORS = { Pending: "#fff9c4", "In Progress": "#bbdefb", Completed: "#c8e6c9", Closed: "#e0e0e0" };
