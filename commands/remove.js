const { ApplicationCommandOptionType, Colors, EmbedBuilder } = require("discord.js");
const { ensurePlayerAndVoice } = require("../util/CommandChecks");
const { getTrackTitle } = require("../util/TrackHelpers");

async function handleRemove(client, target, trackNumber, { GuildDB }) {
  const check = ensurePlayerAndVoice(client, target, { requireQueue: true });
  if (!check) return;
  const { player } = check;

  if (!trackNumber || Number.isNaN(trackNumber)) {
    return client.sendTime(
      target,
      `**Usage:** \`${GuildDB.prefix}remove [track]\``
    );
  }

  if (trackNumber < 1 || trackNumber > player.queue.tracks.length) {
    return client.sendTime(
      target,
      `❌ | **The queue only has \`${player.queue.tracks.length}\` song(s)!**`
    );
  }

  const index = trackNumber - 1;
  const removed = player.queue.tracks[index];
  await player.queue.remove(index);

  const embed = new EmbedBuilder()
    .setColor(Colors.Green)
    .setDescription(
      `✅ | Removed track \`${trackNumber}\`: **${getTrackTitle(removed)}**`
    );

  return client.replyOrSend(target, { embeds: [embed] });
}

module.exports = {
  name: "remove",
  description: "Remove a song from the queue",
  usage: "[number]",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["rm"],
  run: async (client, message, args, ctx) => {
    const trackNumber = args[0] ? Number.parseInt(args[0], 10) : NaN;
    return handleRemove(client, message, trackNumber, ctx);
  },
  SlashCommand: {
    options: [
      {
        name: "track",
        description: "Track position in queue to remove",
        type: ApplicationCommandOptionType.Integer,
        required: true,
        min_value: 1,
      },
    ],
    run: async (client, interaction, options, ctx) => {
      const trackNumber = options.getInteger("track", true);
      return handleRemove(client, interaction, trackNumber, ctx);
    },
  },
};
