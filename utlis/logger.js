const { createLogger, transports, format } = require("winston");
const path = require("path");

const logFormat = format.printf(({ level, message, timestamp }) => {
  return `${timestamp} [${level.toUpperCase()}]: ${message}`;
});

const logger = createLogger({
  level: "info",
  format: format.combine(
    format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    logFormat
  ),
  transports: [
    new transports.Console(), // show logs in terminal
    new transports.File({
      filename: path.join(__dirname, "../logs/server.log"), // file path
      maxsize: 5 * 1024 * 1024, 
      maxFiles: 5,
    }),
  ],
});

module.exports = logger;
