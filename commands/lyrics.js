const { ApplicationCommandOptionType, EmbedBuilder } = require("discord.js");
const lyricsFinder = require("lyrics-finder");
const _ = require("lodash");
const { getPlayer } = require("../util/CommandChecks");
const { getTrackThumbnail, getTrackTitle } = require("../util/TrackHelpers");

function cleanTitle(title) {
  return title
    .replace(
      /lyrics|lyric|lyrical|official music video|\(official music video\)|audio|official|official video|official video hd|official hd video|offical video music|\(offical video music\)|extended|hd|(\[.+\])/gi,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function handleLyrics(client, target, rawQuery) {
  const isInteraction = typeof target.isRepliable === "function";
  const player = getPlayer(client, target);

  if (!rawQuery && (!player || !player.queue.current)) {
    return client.sendTime(target, "❌ | **Nothing is playing right now...**");
  }

  const usedCurrentTrack = !rawQuery;
  const searchTitle = cleanTitle(
    rawQuery || getTrackTitle(player.queue.current)
  );

  if (isInteraction) await target.deferReply();

  let lyrics;
  try {
    lyrics = await lyricsFinder("", searchTitle);
  } catch {
    lyrics = "";
  }

  if (!lyrics || !lyrics.trim()) {
    return client.sendTime(
      target,
      `**No lyrics found for -** \`${searchTitle}\``
    );
  }

  const lines = lyrics.split("\n");
  const chunks = _.chunk(lines, 40);
  const thumb =
    usedCurrentTrack && player?.queue?.current
      ? getTrackThumbnail(player.queue.current)
      : null;

  const pages = chunks.map((ly) => {
    const em = new EmbedBuilder()
      .setAuthor({
        name: `Lyrics for: ${searchTitle}`,
        iconURL: client.botconfig.IconURL,
      })
      .setColor(client.botconfig.EmbedColor)
      .setDescription(ly.join("\n").slice(0, 4096));

    if (thumb) em.setThumbnail(thumb);
    return em;
  });

  if (pages.length === 1) {
    return client.replyOrSend(target, { embeds: [pages[0]] });
  }
  return client.Pagination(target, pages);
}

module.exports = {
  name: "lyrics",
  description: "Shows the lyrics of the song searched",
  usage: "[Song Name]",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["ly"],
  run: async (client, message, args) => {
    const rawQuery = args.join(" ").trim();
    return handleLyrics(client, message, rawQuery);
  },
  SlashCommand: {
    options: [
      {
        name: "song",
        description: "Enter a song name to search",
        type: ApplicationCommandOptionType.String,
        required: false,
      },
    ],
    run: async (client, interaction, options) => {
      const rawQuery = (options.getString("song") || "").trim();
      return handleLyrics(client, interaction, rawQuery);
    },
  },
};
