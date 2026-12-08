const enabled = import.meta.env.DEV;

export const logger = {
  info: (...args) => enabled && console.info(...args),
  warn: (...args) => enabled && console.warn(...args),
  error: (...args) => console.error(...args),
};
