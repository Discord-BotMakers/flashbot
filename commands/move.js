const { ApplicationCommandOptionType } = require("discord.js");
const { ensurePlayerAndVoice } = require("../util/CommandChecks");
const { getTrackTitle } = require("../util/TrackHelpers");

async function handleMove(client, target, fromPos, toPos, { GuildDB }) {
  const check = ensurePlayerAndVoice(client, target, { requireQueue: true });
  if (!check) return;
  const { player } = check;

  if (!fromPos || !toPos || Number.isNaN(fromPos) || Number.isNaN(toPos)) {
    return client.sendTime(
      target,
      `**Usage:** \`${GuildDB.prefix}move <from> <to>\``
    );
  }

  const len = player.queue.tracks.length;
  const fromIdx = fromPos - 1;
  const toIdx = toPos - 1;

  if (fromIdx < 0 || fromIdx >= len) {
    return client.sendTime(target, "❌ | **Invalid track number.**");
  }
  if (toIdx < 0 || toIdx >= len) {
    return client.sendTime(target, "❌ | **Invalid track destination.**");
  }

  const [track] = player.queue.tracks.splice(fromIdx, 1);
  player.queue.tracks.splice(toIdx, 0, track);
  if (player.queue.utils && typeof player.queue.utils.save === "function") {
    await player.queue.utils.save();
  }

  return client.sendTime(
    target,
    `✅ | **${getTrackTitle(track)}** has been moved to position \`${toPos}\`.`
  );
}

module.exports = {
  name: "move",
  description: "Moves a track to a specified position",
  usage: "<from> <to>",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["m"],
  run: async (client, message, args, ctx) => {
    const fromPos = args[0] ? Number.parseInt(args[0], 10) : NaN;
    const toPos = args[1] ? Number.parseInt(args[1], 10) : NaN;
    return handleMove(client, message, fromPos, toPos, ctx);
  },
  SlashCommand: {
    options: [
      {
        name: "track",
        description: "Track position to move",
        type: ApplicationCommandOptionType.Integer,
        required: true,
        min_value: 1,
      },
      {
        name: "position",
        description: "New position in the queue",
        type: ApplicationCommandOptionType.Integer,
        required: true,
        min_value: 1,
      },
    ],
    run: async (client, interaction, options, ctx) => {
      const fromPos = options.getInteger("track", true);
      const toPos = options.getInteger("position", true);
      return handleMove(client, interaction, fromPos, toPos, ctx);
    },
  },
};
