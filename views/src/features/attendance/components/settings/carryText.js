// "→ PL, max 10" jaisa carry forward text (leave types table aur policy overview dono ke liye)
export function carryText(type, types) {
  if (!type.carryForward) return "No";
  const target = types.find((t) => t.id === type.carryForwardToTypeId)?.code ?? type.code;
  const max = type.maxCarryForward === null ? "no limit" : `max ${Number(type.maxCarryForward)}`;
  return `→ ${target}, ${max}`;
}
