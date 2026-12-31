const { ensurePlayerAndVoice } = require("../util/CommandChecks");

async function handleLoopQueue(client, target) {
  const check = ensurePlayerAndVoice(client, target);
  if (!check) return;
  const { player } = check;

  if (player.repeatMode === "queue") {
    await player.setRepeatMode("off");
    return client.sendTime(target, "🔁 **Queue Loop** `disabled`");
  }

  await player.setRepeatMode("queue");
  return client.sendTime(target, "🔁 **Queue Loop** `enabled`");
}

module.exports = {
  name: "loopqueue",
  description: "Loop the whole queue",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["lq", "repeatqueue", "rq"],
  run: async (client, message) => handleLoopQueue(client, message),
  SlashCommand: {
    options: [],
    run: async (client, interaction) => handleLoopQueue(client, interaction),
  },
};
