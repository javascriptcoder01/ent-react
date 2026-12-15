// pendingFiles.js — keeps the chosen attachment File outside Redux.
// Redux actions must stay serializable, so the form puts the File here and sends only its key;
// the saga takes it back out and builds the FormData.
const files = new Map();
let next = 0;

export function keepFile(file) {
  if (!file) return null;
  next += 1;
  const key = `file-${next}`;
  files.set(key, file);
  return key;
}

export function takeFile(key) {
  if (!key) return null;
  const file = files.get(key) ?? null;
  files.delete(key);
  return file;
}
