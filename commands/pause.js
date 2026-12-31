const { EmbedBuilder } = require("discord.js");
const { ensurePlayerAndVoice, setPaused } = require("../util/CommandChecks");

module.exports = {
  name: "pause",
  description: "Pauses the music",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: [],
  run: async (client, message, args, { GuildDB }) => {
    const check = ensurePlayerAndVoice(client, message);
    if (!check) return;
    const { player } = check;

    if (player.paused) {
      return client.sendTime(message, "❌ | **Music is already paused!**");
    }

    await setPaused(player, true);
    const embed = new EmbedBuilder()
      .setAuthor({ name: "Paused!", iconURL: client.botconfig.IconURL })
      .setColor(client.botconfig.EmbedColor)
      .setDescription(`Type \`${GuildDB.prefix}resume\` to continue playing!`);

    await message.channel.send({ embeds: [embed] });
    await message.react("✅").catch(() => {});
  },
  SlashCommand: {
    options: [],
    run: async (client, interaction, options, { GuildDB }) => {
      const check = ensurePlayerAndVoice(client, interaction);
      if (!check) return;
      const { player } = check;

      if (player.paused) {
        return client.sendTime(interaction, "❌ | **Music is already paused!**");
      }

      await setPaused(player, true);
      return client.sendTime(
        interaction,
        `**⏸ Paused!** Use \`${GuildDB.prefix}resume\` or \`/resume\` to continue.`
      );
    },
  },
};
