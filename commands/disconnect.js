const { ensurePlayerAndVoice } = require("../util/CommandChecks");

module.exports = {
  name: "disconnect",
  description: "Stop the music and leave the voice channel",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["leave", "exit", "quit", "dc", "stop"],
  run: async (client, message) => {
    const check = ensurePlayerAndVoice(client, message);
    if (!check) return;
    const { player } = check;

    await player.destroy("disconnectCommand");
    await client.sendTime(message, ":notes: | **Disconnected!**");
    await message.react("✅").catch(() => {});
  },
  SlashCommand: {
    options: [],
    run: async (client, interaction) => {
      const check = ensurePlayerAndVoice(client, interaction);
      if (!check) return;
      const { player } = check;

      await player.destroy("disconnectCommand");
      return client.sendTime(interaction, ":notes: | **Disconnected!**");
    },
  },
};
