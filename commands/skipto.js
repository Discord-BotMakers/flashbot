const { ApplicationCommandOptionType } = require("discord.js");
const { ensurePlayerAndVoice } = require("../util/CommandChecks");

async function doSkipTo(client, target, position, { GuildDB }) {
  const check = ensurePlayerAndVoice(client, target, { requireCurrent: true });
  if (!check) return;
  const { player } = check;

  if (!position || Number.isNaN(position)) {
    return client.sendTime(
      target,
      `**Usage**: \`${GuildDB.prefix}skipto [number]\``
    );
  }

  if (position < 1 || position > player.queue.tracks.length) {
    return client.sendTime(
      target,
      "❌ | **That song is not in the queue! Please try again.**"
    );
  }

  if (position > 1) {
    await player.queue.splice(0, position - 1);
  }
  await player.skip();

  return client.sendTime(
    target,
    `⏭ | **Skipped to track \`${position}\`!**`
  );
}

module.exports = {
  name: "skipto",
  description: "Skip to a song in the queue",
  usage: "<number>",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["st"],
  run: async (client, message, args, ctx) => {
    const position = args[0] ? Number.parseInt(args[0], 10) : NaN;
    return doSkipTo(client, message, position, ctx);
  },
  SlashCommand: {
    options: [
      {
        name: "position",
        description: "Queue position to skip to",
        type: ApplicationCommandOptionType.Integer,
        required: true,
        min_value: 1,
      },
    ],
    run: async (client, interaction, options, ctx) => {
      const position = options.getInteger("position", true);
      return doSkipTo(client, interaction, position, ctx);
    },
  },
};
