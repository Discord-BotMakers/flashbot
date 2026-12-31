const { EmbedBuilder } = require("discord.js");
const { getPlayer } = require("../util/CommandChecks");
const { formatDuration } = require("../util/FormatDuration");
const {
  formatRequesterMention,
  getTrackDuration,
  getTrackThumbnail,
  getTrackTitle,
  getTrackUri,
  isTrackStream,
} = require("../util/TrackHelpers");

async function handleNowPlaying(client, target) {
  const player = getPlayer(client, target);
  if (!player || !player.queue.current) {
    return client.sendTime(target, "❌ | **Nothing is playing right now...**");
  }

  const song = player.queue.current;
  const duration = getTrackDuration(song);
  const stream = isTrackStream(song);
  const bar = client.ProgressBar(player.position, duration, 15).Bar;

  const embed = new EmbedBuilder()
    .setAuthor({
      name: "Currently playing",
      iconURL: client.botconfig.IconURL,
    })
    .setColor(client.botconfig.EmbedColor)
    .setDescription(`[${getTrackTitle(song)}](${getTrackUri(song)})`)
    .addFields(
      {
        name: "Requested by",
        value: formatRequesterMention(song.requester),
        inline: true,
      },
      {
        name: "Duration",
        value: `${bar} \`${formatDuration(player.position)} / ${formatDuration(
          duration,
          stream
        )}\``,
        inline: false,
      }
    );

  const thumb = getTrackThumbnail(song);
  if (thumb) embed.setThumbnail(thumb);

  return client.replyOrSend(target, { embeds: [embed] });
}

module.exports = {
  name: "nowplaying",
  description: "See what song is currently playing",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["np"],
  run: async (client, message) => handleNowPlaying(client, message),
  SlashCommand: {
    options: [],
    run: async (client, interaction) => handleNowPlaying(client, interaction),
  },
};
