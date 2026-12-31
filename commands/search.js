const { ApplicationCommandOptionType, EmbedBuilder } = require("discord.js");
const _ = require("lodash");
const {
  ensureNodeConnected,
  ensureVoiceChannel,
} = require("../util/CommandChecks");
const { formatDuration } = require("../util/FormatDuration");
const {
  getTrackAuthor,
  getTrackDuration,
  getTrackThumbnail,
  getTrackTitle,
  getTrackUri,
  isTrackStream,
} = require("../util/TrackHelpers");

async function handleSearch(client, target, query, requester, { GuildDB }) {
  const isInteraction = typeof target.isRepliable === "function";

  const voiceChannel = ensureVoiceChannel(client, target, { requireSame: true });
  if (!voiceChannel) return;

  if (!query) {
    return client.sendTime(
      target,
      `**Usage - **\`${GuildDB.prefix}search [query]\``
    );
  }

  if (!ensureNodeConnected(client, target)) return;

  if (isInteraction) await target.deferReply();

  const player = client.Manager.createPlayer({
    guildId: target.guild.id,
    voiceChannelId: voiceChannel.id,
    textChannelId: target.channel.id,
    selfDeaf: client.botconfig.ServerDeafen,
    volume: client.botconfig.DefaultVolume,
  });

  if (!player.connected) {
    await player.connect();
  }

  let res;
  try {
    res = await player.search({ query }, requester);
  } catch (err) {
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("searchError").catch(() => {});
    }
    return client.sendError(
      target,
      `There was an error while searching: ${err.message}`
    );
  }

  if (res.loadType === "error") {
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("loadError").catch(() => {});
    }
    return client.sendError(
      target,
      `There was an error while searching: ${res.exception?.message || "Unknown error"}`
    );
  }

  if (res.loadType === "empty" || !res.tracks || res.tracks.length === 0) {
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("noMatches").catch(() => {});
    }
    return client.sendTime(target, `❌ | **No matches found for -** \`${query}\``);
  }

  // If user passed a direct track or playlist URL, enqueue immediately
  if (res.loadType === "track") {
    const track = res.tracks[0];
    await player.queue.add(track);
    if (!player.playing && !player.paused) await player.play();
    return client.sendTime(
      target,
      `**Added to queue:** [${getTrackTitle(track)}](${getTrackUri(track)})`
    );
  }

  if (res.loadType === "playlist") {
    await player.queue.add(res.tracks);
    if (!player.playing && !player.paused) await player.play();
    return client.sendTime(
      target,
      `**Playlist added to queue:** **${res.playlist?.name || "Playlist"}**\nEnqueued: **${res.tracks.length} songs**`
    );
  }

  const tracks = res.tracks.slice(0, 20).map((t, i) => ({ track: t, index: i }));
  const pages = _.chunk(tracks, 10).map((chunk) => {
    const desc = chunk
      .map(
        ({ track, index }) =>
          `\`${index + 1}.\` [${getTrackTitle(track)}](${getTrackUri(track)})\nDuration: \`${formatDuration(
            getTrackDuration(track),
            isTrackStream(track)
          )}\``
      )
      .join("\n\n");

    return new EmbedBuilder()
      .setAuthor({
        name: `Search Results for ${query}`,
        iconURL: client.botconfig.IconURL,
      })
      .setColor(client.botconfig.EmbedColor)
      .setDescription(desc);
  });

  await client.Pagination(target, pages);

  const channel = target.channel;
  const promptMsg = await channel.send(
    `**Type the number of the song you want to play (\`1-${tracks.length}\`) or \`cancel\`. Expires in \`30 seconds\`.**`
  );

  let collected;
  try {
    collected = await channel.awaitMessages({
      filter: (m) =>
        m.author.id === requester.id && /^(\d+|cancel|end)$/i.test(m.content.trim()),
      max: 1,
      time: 30_000,
      errors: ["time"],
    });
  } catch {
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("searchTimeout").catch(() => {});
    }
    return promptMsg
      .edit("**You took too long to respond. Run the command again to search.**")
      .catch(() => {});
  }

  const replyContent = collected.first().content.trim().toLowerCase();
  if (replyContent === "cancel" || replyContent === "end") {
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("searchCancelled").catch(() => {});
    }
    return client.sendTime(channel, "✅ | **Search cancelled.**");
  }

  const index = Number.parseInt(replyContent, 10) - 1;
  if (Number.isNaN(index) || index < 0 || index >= tracks.length) {
    return client.sendTime(
      channel,
      `❌ | **Please choose a valid number between \`1-${tracks.length}\`.**`
    );
  }

  const chosen = tracks[index].track;
  await player.queue.add(chosen);
  const startedNow = !player.playing && !player.paused;
  if (startedNow) {
    await player.play();
  }

  const addedEmbed = new EmbedBuilder()
    .setAuthor({
      name: "Added to queue",
      iconURL: client.botconfig.IconURL,
    })
    .setColor(client.botconfig.EmbedColor)
    .setDescription(`[${getTrackTitle(chosen)}](${getTrackUri(chosen)})`)
    .addFields(
      { name: "Author", value: getTrackAuthor(chosen), inline: true },
      {
        name: "Duration",
        value: `\`${formatDuration(
          getTrackDuration(chosen),
          isTrackStream(chosen)
        )}\``,
        inline: true,
      }
    );

  if (!startedNow && player.queue.tracks.length > 0) {
    addedEmbed.addFields({
      name: "Position in queue",
      value: `\`${player.queue.tracks.length}\``,
      inline: true,
    });
  }

  const thumb = getTrackThumbnail(chosen);
  if (thumb) addedEmbed.setThumbnail(thumb);

  return channel.send({ embeds: [addedEmbed] });
}

module.exports = {
  name: "search",
  description: "Shows a result of songs based on the search query",
  usage: "[song]",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["se"],
  run: async (client, message, args, ctx) => {
    const query = args.join(" ").trim();
    return handleSearch(client, message, query, message.author, ctx);
  },
  SlashCommand: {
    options: [
      {
        name: "song",
        description: "Song name or URL to search",
        type: ApplicationCommandOptionType.String,
        required: true,
      },
    ],
    run: async (client, interaction, options, ctx) => {
      const query = options.getString("song", true).trim();
      return handleSearch(client, interaction, query, interaction.user, ctx);
    },
  },
};
