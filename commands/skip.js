const { ApplicationCommandOptionType } = require("discord.js");
const { ensurePlayerAndVoice } = require("../util/CommandChecks");

async function doSkip(client, target, skipTo) {
  const check = ensurePlayerAndVoice(client, target, { requireCurrent: true });
  if (!check) return;
  const { player } = check;

  if (skipTo !== null && skipTo !== undefined) {
    if (
      Number.isNaN(skipTo) ||
      skipTo < 1 ||
      skipTo > player.queue.tracks.length
    ) {
      return client.sendTime(target, "❌ | **Invalid number to skip to!**");
    }
    if (skipTo > 1) {
      await player.queue.splice(0, skipTo - 1);
    }
  }

  await player.skip();
  return true;
}

module.exports = {
  name: "skip",
  description: "Skip the current song",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["s", "next"],
  run: async (client, message, args) => {
    const skipTo = args[0] ? Number.parseInt(args[0], 10) : null;
    const ok = await doSkip(client, message, skipTo);
    if (ok === true) {
      await message.react("✅").catch(() => {});
    }
  },
  SlashCommand: {
    options: [
      {
        name: "to",
        description: "Optional queue position to skip to",
        type: ApplicationCommandOptionType.Integer,
        required: false,
        min_value: 1,
      },
    ],
    run: async (client, interaction, options) => {
      const skipTo = options.getInteger("to");
      const ok = await doSkip(client, interaction, skipTo);
      if (ok === true) {
        return client.sendTime(interaction, "⏭ | **Skipped!**");
      }
    },
  },
};
