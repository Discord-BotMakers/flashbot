const {
  EmbedBuilder,
  InviteTargetType,
  PermissionFlagsBits,
} = require("discord.js");
const { ensureVoiceChannel } = require("../util/CommandChecks");

const YOUTUBE_TOGETHER_APP_ID = "880218394199220334";

async function handleYouTube(client, target) {
  const voiceChannel = ensureVoiceChannel(client, target, {
    requireSame: false,
  });
  if (!voiceChannel) return;

  const botMember = target.guild.members.me;
  if (
    !voiceChannel
      .permissionsFor(botMember)
      ?.has(PermissionFlagsBits.CreateInstantInvite)
  ) {
    return client.sendTime(
      target,
      "❌ | **Bot doesn't have Create Invite permission!**"
    );
  }

  let invite;
  try {
    invite = await voiceChannel.createInvite({
      targetType: InviteTargetType.EmbeddedApplication,
      targetApplication: YOUTUBE_TOGETHER_APP_ID,
      maxAge: 86400,
      maxUses: 0,
    });
  } catch (err) {
    client.logger.error(`Failed to create YouTube Together invite: ${err.message}`);
    return client.sendError(
      target,
      "Failed to create YouTube Together invite. Please try again later."
    );
  }

  const embed = new EmbedBuilder()
    .setAuthor({
      name: "YouTube Together",
      iconURL: "https://cdn.discordapp.com/emojis/749289646097432667.png?v=1",
    })
    .setColor("#FF0000")
    .setDescription(
      `Using **YouTube Together** you can watch YouTube with your friends in a Voice Channel. Click *Join YouTube Together* to join in!\n\n__**[Join YouTube Together](${invite.url})**__\n\n⚠ **Note:** This only works on Desktop / supported clients.`
    );

  return client.replyOrSend(target, { embeds: [embed] });
}

module.exports = {
  name: "youtube",
  description: "Starts a YouTube Together session",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["yt"],
  run: async (client, message) => handleYouTube(client, message),
  SlashCommand: {
    options: [],
    run: async (client, interaction) => handleYouTube(client, interaction),
  },
};
