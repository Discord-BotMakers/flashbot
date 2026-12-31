const { ActivityType } = require("discord.js");

const ACTIVITY_TYPE_MAP = {
  Playing: ActivityType.Playing,
  Streaming: ActivityType.Streaming,
  Listening: ActivityType.Listening,
  Watching: ActivityType.Watching,
  Custom: ActivityType.Custom,
  Competing: ActivityType.Competing,
};

/**
 * @param {import("../structures/DiscordMusicBot")} client
 */
module.exports = async (client) => {
  client.Ready = true;

  const presenceType =
    ACTIVITY_TYPE_MAP[client.botconfig.Presence.type] ?? ActivityType.Listening;

  client.user.setPresence({
    status: client.botconfig.Presence.status || "online",
    activities: [
      {
        name: client.botconfig.Presence.name || "lofi || .help",
        type: presenceType,
      },
    ],
  });

  try {
    await client.Manager.init({
      id: client.user.id,
      username: client.user.username,
    });
  } catch (err) {
    client.logger.error(`Failed to initialize Lavalink manager: ${err.message}`);
  }

  client.log("Successfully Logged in as " + client.user.tag);
  await client.RegisterSlashCommands();
};
