const { ApplicationCommandOptionType } = require("discord.js");
const {
  ensureVoiceChannel,
  getPlayer,
} = require("../util/CommandChecks");

async function handleVolume(client, target, vol) {
  const player = getPlayer(client, target);
  if (!player) {
    return client.sendTime(target, "❌ | **Nothing is playing right now...**");
  }

  if (vol === null || vol === undefined) {
    return client.sendTime(
      target,
      `🔉 | Current volume: \`${player.volume}\`.`
    );
  }

  if (!ensureVoiceChannel(client, target, { requireSame: true })) return;

  if (Number.isNaN(vol) || vol < 0 || vol > 100) {
    return client.sendTime(
      target,
      "❌ | **Please choose a number between `0 - 100`**"
    );
  }

  await player.setVolume(vol);
  return client.sendTime(target, `🔉 | **Volume set to** \`${player.volume}\``);
}

module.exports = {
  name: "volume",
  description: "Check or change the current volume",
  usage: "<volume>",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["vol", "v"],
  run: async (client, message, args) => {
    const vol = args[0] !== undefined ? Number.parseInt(args[0], 10) : null;
    return handleVolume(client, message, vol);
  },
  SlashCommand: {
    options: [
      {
        name: "amount",
        description: "Enter a volume from 0-100",
        type: ApplicationCommandOptionType.Integer,
        required: false,
        min_value: 0,
        max_value: 100,
      },
    ],
    run: async (client, interaction, options) => {
      const vol = options.getInteger("amount");
      return handleVolume(client, interaction, vol);
    },
  },
};
