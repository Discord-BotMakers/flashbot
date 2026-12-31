require("dotenv").config();

const DiscordMusicBot = require("./structures/DiscordMusicBot");
const client = new DiscordMusicBot();

client.build().catch((err) => {
  client.logger.error(`Fatal startup error: ${err.stack || err.message}`);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  client.logger.error(
    `Unhandled Rejection: ${reason instanceof Error ? reason.stack || reason.message : reason}`
  );
});

process.on("uncaughtException", (err) => {
  client.logger.error(`Uncaught Exception: ${err.stack || err.message}`);
});

module.exports = client;
