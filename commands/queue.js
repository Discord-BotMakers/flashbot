const { EmbedBuilder } = require("discord.js");
const _ = require("lodash");
const { getPlayer } = require("../util/CommandChecks");
const { formatDuration } = require("../util/FormatDuration");
const {
  formatRequesterMention,
  getQueueTotalDuration,
  getTrackDuration,
  getTrackThumbnail,
  getTrackTitle,
  getTrackUri,
  isTrackStream,
} = require("../util/TrackHelpers");

async function handleQueue(client, target) {
  const player = getPlayer(client, target);
  if (!player || !player.queue.current) {
    return client.sendTime(target, "❌ | **Nothing is playing right now...**");
  }

  const current = player.queue.current;
  const currentDuration = getTrackDuration(current);
  const currentStream = isTrackStream(current);
  const thumb = getTrackThumbnail(current);
  const bar = client.ProgressBar(player.position, currentDuration, 15).Bar;
  const durationDisplay = `${bar} \`[${formatDuration(
    player.position
  )} / ${formatDuration(currentDuration, currentStream)}]\``;

  const upcoming = player.queue.tracks || [];
  if (upcoming.length === 0) {
    const embed = new EmbedBuilder()
      .setAuthor({
        name: "Currently playing",
        iconURL: client.botconfig.IconURL,
      })
      .setColor(client.botconfig.EmbedColor)
      .setDescription(`[${getTrackTitle(current)}](${getTrackUri(current)})`)
      .addFields(
        {
          name: "Requested by",
          value: formatRequesterMention(current.requester),
          inline: true,
        },
        { name: "Duration", value: durationDisplay, inline: false }
      );

    if (thumb) embed.setThumbnail(thumb);
    return client.replyOrSend(target, { embeds: [embed] });
  }

  const songs = upcoming.map((track, index) => ({ track, index }));
  const totalDuration = getQueueTotalDuration(player);

  const pages = _.chunk(songs, 10).map((chunk) => {
    const songsDescription = chunk
      .map(
        ({ track, index }) =>
          `\`${index + 1}.\` [${getTrackTitle(track)}](${getTrackUri(track)})\n\`${formatDuration(
            getTrackDuration(track),
            isTrackStream(track)
          )}\` **|** Requested by: ${formatRequesterMention(track.requester)}`
      )
      .join("\n\n");

    const embed = new EmbedBuilder()
      .setAuthor({ name: "Queue", iconURL: client.botconfig.IconURL })
      .setColor(client.botconfig.EmbedColor)
      .setDescription(
        `**Currently Playing:**\n[${getTrackTitle(current)}](${getTrackUri(
          current
        )})\n\n**Up Next:**\n${songsDescription}`
      )
      .addFields(
        { name: "Total songs", value: `\`${upcoming.length}\``, inline: true },
        {
          name: "Total length",
          value: `\`${formatDuration(totalDuration)}\``,
          inline: true,
        },
        {
          name: "Requested by",
          value: formatRequesterMention(current.requester),
          inline: true,
        },
        { name: "Current song duration", value: durationDisplay, inline: false }
      );

    if (thumb) embed.setThumbnail(thumb);
    return embed;
  });

  if (pages.length === 1) {
    return client.replyOrSend(target, { embeds: [pages[0]] });
  }
  return client.Pagination(target, pages);
}

module.exports = {
  name: "queue",
  description: "Shows all currently enqueued songs",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["q"],
  run: async (client, message) => handleQueue(client, message),
  SlashCommand: {
    options: [],
    run: async (client, interaction) => handleQueue(client, interaction),
  },
};
