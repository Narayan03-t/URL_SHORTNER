const isSilent = () =>
  process.env.LOG_LEVEL === "silent" ||
  (process.env.NODE_ENV === "test" && process.env.LOG_LEVEL !== "debug");

const writeLog = (level, message, meta = {}) => {
  if (isSilent()) return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else {
    console.log(line);
  }
};

export const logger = {
  info: (message, meta) => writeLog("info", message, meta),
  warn: (message, meta) => writeLog("warn", message, meta),
  error: (message, meta) => writeLog("error", message, meta),
};
