const { ensurePlayerAndVoice, setPaused } = require("../util/CommandChecks");

module.exports = {
  name: "resume",
  description: "Resumes the music",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: [],
  run: async (client, message) => {
    const check = ensurePlayerAndVoice(client, message);
    if (!check) return;
    const { player } = check;

    if (!player.paused) {
      return client.sendTime(message, "❌ | **Music is already playing!**");
    }

    await setPaused(player, false);
    await message.react("✅").catch(() => {});
  },
  SlashCommand: {
    options: [],
    run: async (client, interaction) => {
      const check = ensurePlayerAndVoice(client, interaction);
      if (!check) return;
      const { player } = check;

      if (!player.paused) {
        return client.sendTime(interaction, "❌ | **Music is already playing!**");
      }

      await setPaused(player, false);
      return client.sendTime(interaction, "**⏯ Resumed!**");
    },
  },
};
