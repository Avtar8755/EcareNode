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
    format.colorize(),
    format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    format.printf(({ level, message, timestamp }) => {
      return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    })
  ),
  transports: [
    new transports.Console(),
    new transports.File({
      filename: path.join(logDir, "server.log"),
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
    new transports.File({
      filename: path.join(logDir, "error.log"),
      level: "error",
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});


module.exports = logger;
