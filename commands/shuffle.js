const { ensurePlayerAndVoice } = require("../util/CommandChecks");

async function handleShuffle(client, target) {
  const check = ensurePlayerAndVoice(client, target, { requireQueue: true });
  if (!check) return;
  const { player } = check;

  if (player.queue.tracks.length < 2) {
    return client.sendTime(
      target,
      "❌ | **Not enough songs in the queue to shuffle!**"
    );
  }

  await player.queue.shuffle();
  return client.sendTime(target, "✅ | **Shuffled the queue!**");
}

module.exports = {
  name: "shuffle",
  description: "Shuffles the queue",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["shuff"],
  run: async (client, message) => handleShuffle(client, message),
  SlashCommand: {
    options: [],
    run: async (client, interaction) => handleShuffle(client, interaction),
  },
};
