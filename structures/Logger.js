const winston = require("winston");

class Logger {
  constructor(loggingFile) {
    this.logger = winston.createLogger({
      level: "info",
      format: winston.format.combine(
        winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
        winston.format.printf(
          ({ timestamp, level, message }) =>
            `${timestamp} | ${level.toUpperCase()}: ${message}`
        )
      ),
      transports: [new winston.transports.File({ filename: loggingFile })],
    });
  }

  _formatTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
      d.getDate()
    )} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  log(text) {
    const msg = text instanceof Error ? text.stack || text.message : String(text);
    this.logger.info(msg);
    console.log(`\x1b[32m${this._formatTimestamp()}\x1b[0m \x1b[33m| Info: ${msg}\x1b[0m`);
  }

  error(text) {
    const msg = text instanceof Error ? text.stack || text.message : String(text);
    this.logger.error(msg);
    console.error(`\x1b[31m${this._formatTimestamp()} | Error: ${msg}\x1b[0m`);
  }
}

module.exports = Logger;
