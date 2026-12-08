const listeners = new Set();
let nextId = 0;

function emit(type, message) {
  nextId += 1;
  listeners.forEach((listener) => listener({ id: nextId, type, message }));
}

export const toast = {
  success: (message) => emit("success", message),
  error: (message) => emit("error", message),
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
