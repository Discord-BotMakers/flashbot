const { ApplicationCommandOptionType } = require("discord.js");
const { ensurePlayerAndVoice } = require("../util/CommandChecks");
const { formatDuration } = require("../util/FormatDuration");
const { getTrackDuration, isTrackSeekable } = require("../util/TrackHelpers");

async function doSeek(client, target, timeInput, { GuildDB }) {
  const check = ensurePlayerAndVoice(client, target, { requireCurrent: true });
  if (!check) return;
  const { player } = check;

  if (!isTrackSeekable(player.queue.current)) {
    return client.sendTime(target, "❌ | **I'm not able to seek this song!**");
  }

  const seekSeconds = client.ParseHumanTime(timeInput);
  if (seekSeconds === false || Number.isNaN(seekSeconds) || seekSeconds < 0) {
    return client.sendTime(
      target,
      `**Usage - **\`${GuildDB.prefix}seek <number s/m/h>\`\n**Example - **\`${GuildDB.prefix}seek 2m 10s\``
    );
  }

  const seekMs = Math.floor(seekSeconds * 1000);
  const duration = getTrackDuration(player.queue.current);
  if (duration > 0 && seekMs > duration) {
    return client.sendTime(
      target,
      `❌ | **Timestamp exceeds track duration (\`${formatDuration(duration)}\`)!**`
    );
  }

  await player.seek(seekMs);
  return formatDuration(seekMs);
}

module.exports = {
  name: "seek",
  description: "Seek to a position in the song",
  usage: "<time s/m/h>",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["forward"],
  run: async (client, message, args, ctx) => {
    const formatted = await doSeek(client, message, args.join(" "), ctx);
    if (typeof formatted === "string") {
      await message.react("✅").catch(() => {});
    }
  },
  SlashCommand: {
    options: [
      {
        name: "position",
        description: "Timestamp to seek to (example: 2m 10s)",
        type: ApplicationCommandOptionType.String,
        required: true,
      },
    ],
    run: async (client, interaction, options, ctx) => {
      const position = options.getString("position", true);
      const formatted = await doSeek(client, interaction, position, ctx);
      if (typeof formatted === "string") {
        return client.sendTime(
          interaction,
          `✅ | **Seeked to** \`${formatted}\``
        );
      }
    },
  },
};
