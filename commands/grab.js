const { EmbedBuilder } = require("discord.js");
const { ensurePlayerAndVoice } = require("../util/CommandChecks");
const { formatDuration } = require("../util/FormatDuration");
const {
  formatRequesterTag,
  getRequesterAvatar,
  getTrackAuthor,
  getTrackDuration,
  getTrackThumbnail,
  getTrackTitle,
  getTrackUri,
  isTrackStream,
} = require("../util/TrackHelpers");

async function handleGrab(client, target, user, { GuildDB }) {
  const check = ensurePlayerAndVoice(client, target, { requireCurrent: true });
  if (!check) return;
  const { player } = check;

  const song = player.queue.current;
  const embed = new EmbedBuilder()
    .setAuthor({
      name: "Song saved",
      iconURL: client.user.displayAvatarURL(),
    })
    .setURL(getTrackUri(song))
    .setColor(client.botconfig.EmbedColor)
    .setTimestamp()
    .setTitle(`**${getTrackTitle(song)}**`)
    .addFields(
      {
        name: "⌛ Duration:",
        value: `\`${formatDuration(getTrackDuration(song), isTrackStream(song))}\``,
        inline: true,
      },
      {
        name: "🎵 Author:",
        value: `\`${getTrackAuthor(song)}\``,
        inline: true,
      },
      {
        name: "▶ Play it:",
        value: `\`${GuildDB.prefix}play ${getTrackUri(song)}\``,
        inline: false,
      },
      {
        name: "🔎 Saved in:",
        value: `<#${target.channel.id}>`,
        inline: false,
      }
    )
    .setFooter({
      text: `Requested by: ${formatRequesterTag(song.requester)}`,
      iconURL: getRequesterAvatar(song.requester),
    });

  const thumb = getTrackThumbnail(song);
  if (thumb) embed.setThumbnail(thumb);

  try {
    await user.send({ embeds: [embed] });
  } catch {
    return client.sendTime(target, "❌ | **Your DMs are disabled.**");
  }

  return client.sendTime(target, "✅ | **Check your DMs!**");
}

module.exports = {
  name: "grab",
  description: "Saves the current song to your Direct Messages",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["save"],
  run: async (client, message, args, ctx) =>
    handleGrab(client, message, message.author, ctx),
  SlashCommand: {
    options: [],
    run: async (client, interaction, options, ctx) =>
      handleGrab(client, interaction, interaction.user, ctx),
  },
};
