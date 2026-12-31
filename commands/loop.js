const { ensurePlayerAndVoice } = require("../util/CommandChecks");

async function handleLoop(client, target) {
  const check = ensurePlayerAndVoice(client, target);
  if (!check) return;
  const { player } = check;

  if (player.repeatMode === "track") {
    await player.setRepeatMode("off");
    return client.sendTime(target, "🔂 Track Loop `Disabled`");
  }

  await player.setRepeatMode("track");
  return client.sendTime(target, "🔂 Track Loop `Enabled`");
}

module.exports = {
  name: "loop",
  description: "Loop the current song",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["l", "repeat"],
  run: async (client, message) => handleLoop(client, message),
  SlashCommand: {
    options: [],
    run: async (client, interaction) => handleLoop(client, interaction),
  },
};
