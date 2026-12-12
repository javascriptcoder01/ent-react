// Carry forward text such as "→ PL, max 10" (used by both the leave types table and the policy overview)
export function carryText(type, types) {
  if (!type.carryForward) return "No";
  const target = types.find((t) => t.id === type.carryForwardToTypeId)?.code ?? type.code;
  const max = type.maxCarryForward === null ? "no limit" : `max ${Number(type.maxCarryForward)}`;
  return `→ ${target}, ${max}`;
}