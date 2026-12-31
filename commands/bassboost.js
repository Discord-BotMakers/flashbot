const { ApplicationCommandOptionType } = require("discord.js");
const { ensurePlayerAndVoice } = require("../util/CommandChecks");

const LEVELS = {
  none: 0.0,
  low: 0.2,
  medium: 0.3,
  high: 0.35,
};

async function handleBassboost(client, target, rawLevel) {
  const check = ensurePlayerAndVoice(client, target);
  if (!check) return;
  const { player } = check;

  if (!rawLevel) {
    return client.sendTime(
      target,
      "**Please provide a bassboost level.\nAvailable Levels:** `none`, `low`, `medium`, `high`"
    );
  }

  const level = rawLevel.toLowerCase();
  if (!(level in LEVELS)) {
    return client.sendTime(
      target,
      "❌ | **Invalid level! Available Levels:** `none`, `low`, `medium`, `high`"
    );
  }

  const bands = [0, 1, 2].map((band) => ({ band, gain: LEVELS[level] }));
  await player.filterManager.setEQ(bands);

  return client.sendTime(
    target,
    `✅ | **Bassboost level set to** \`${level}\``
  );
}

module.exports = {
  name: "bassboost",
  description: "Enables bass boosting audio effect",
  usage: "<none|low|medium|high>",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["bb", "bass"],
  run: async (client, message, args) => {
    return handleBassboost(client, message, args[0]);
  },
  SlashCommand: {
    options: [
      {
        name: "level",
        description: "Choose a bassboost level",
        type: ApplicationCommandOptionType.String,
        required: true,
        choices: [
          { name: "None", value: "none" },
          { name: "Low", value: "low" },
          { name: "Medium", value: "medium" },
          { name: "High", value: "high" },
        ],
      },
    ],
    run: async (client, interaction, options) => {
      const level = options.getString("level", true);
      return handleBassboost(client, interaction, level);
    },
  },
};
