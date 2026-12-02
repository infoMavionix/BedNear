
type LogLevel = "INFO" | "WARN" | "ERROR" | "DEBUG";

const LOG_LEVELS: Record<LogLevel, number> = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3,
};

const configuredLevel = (
  process.env.LOG_LEVEL || "INFO"
).toUpperCase() as LogLevel;

const currentLogLevel = LOG_LEVELS[configuredLevel] !== undefined
  ? LOG_LEVELS[configuredLevel]
  : LOG_LEVELS.INFO;

function formatMessage(
  level: LogLevel,
  message: string,
  meta?: unknown
) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    level,
    service: "bednear-api",
    message,
    ...(meta !== undefined ? { meta } : {}),
  };

  return JSON.stringify(logEntry);
}

function log(
  level: LogLevel,
  message: string,
  meta?: unknown
): void {
  if (LOG_LEVELS[level] > currentLogLevel) {
    return;
  }

  const formattedLog = formatMessage(level, message, meta);

  switch (level) {
    case "ERROR":
      console.error(formattedLog);
      break;

    case "WARN":
      console.warn(formattedLog);
      break;

    default:
      console.log(formattedLog);
  }
}

export const logger = {
  info(message: string, meta?: unknown): void {
    log("INFO", message, meta);
  },

  warn(message: string, meta?: unknown): void {
    log("WARN", message, meta);
  },

  error(message: string, error?: unknown): void {
    const errorDetails =
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
            stack: error.stack,
          }
        : error;

    log("ERROR", message, errorDetails);
  },

  debug(message: string, meta?: unknown): void {
    log("DEBUG", message, meta);
  },
};

export default logger;
