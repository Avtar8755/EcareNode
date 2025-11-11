const { createLogger, transports, format } = require("winston");
const path = require("path");
const fs = require("fs");

// Base logs directory
const baseLogDir = path.join(__dirname, "../logs");

// Ensure base folder exists
if (!fs.existsSync(baseLogDir)) {
  fs.mkdirSync(baseLogDir);
}

// Create date-based folder: e.g. logs/2025-11-11/
const today = new Date().toISOString().split("T")[0];
const logDir = path.join(baseLogDir, today);

// Ensure today's folder exists
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir);
}

// Define log format
const logFormat = format.printf(({ level, message, timestamp }) => {
  return `${timestamp} [${level.toUpperCase()}]: ${message}`;
});

// Create the logger instance
const logger = createLogger({
  level: "info",
  format: format.combine(
    format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    logFormat
  ),
  transports: [
    // Console output
    new transports.Console(),

    // Daily log file (for info and above)
    new transports.File({
      filename: path.join(logDir, "server.log"),
      maxsize: 5 * 1024 * 1024, // 5 MB per file
      maxFiles: 5,              // Keep 5 old log files
    }),

    // Separate error file
    new transports.File({
      filename: path.join(logDir, "error.log"),
      level: "error",
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});

module.exports = logger;
