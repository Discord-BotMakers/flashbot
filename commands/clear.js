const { ensurePlayerAndVoice } = require("../util/CommandChecks");

async function handleClear(client, target) {
  const check = ensurePlayerAndVoice(client, target, { requireQueue: true });
  if (!check) return;
  const { player } = check;

  await player.queue.splice(0, player.queue.tracks.length);
  return client.sendTime(target, "✅ | **Cleared the queue!**");
}

module.exports = {
  name: "clear",
  description: "Clears the server queue",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["cl", "cls"],
  run: async (client, message) => handleClear(client, message),
  SlashCommand: {
    options: [],
    run: async (client, interaction) => handleClear(client, interaction),
  },
};
