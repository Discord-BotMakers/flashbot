const { ApplicationCommandOptionType, EmbedBuilder } = require("discord.js");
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

async function handlePlay(client, target, query, requester, { GuildDB }) {
  const isInteraction = typeof target.isRepliable === "function";

  const voiceChannel = ensureVoiceChannel(client, target, { requireSame: true });
  if (!voiceChannel) return;

  if (!query) {
    return client.sendTime(
      target,
      `**Usage - **\`${GuildDB.prefix}play [song]\``
    );
  }

  if (!ensureNodeConnected(client, target)) return;

  let searchingMsg = null;
  if (isInteraction) {
    await target.deferReply();
  } else {
    searchingMsg = await target.channel.send("🔎 Searching...");
  }

  const sendResult = async (payload) => {
    if (isInteraction) return target.editReply(payload);
    if (searchingMsg) return searchingMsg.edit(payload).catch(() => target.channel.send(payload));
    return target.channel.send(payload);
  };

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
    client.logger.error(`Search failed for "${query}": ${err.message}`);
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("searchError").catch(() => {});
    }
    return sendResult({
      embeds: [
        new EmbedBuilder()
          .setColor(client.botconfig.EmbedColor)
          .setDescription(`❌ | **There was an error while searching:** ${err.message}`),
      ],
    });
  }

  if (res.loadType === "error") {
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("loadError").catch(() => {});
    }
    return sendResult({
      embeds: [
        new EmbedBuilder()
          .setColor(client.botconfig.EmbedColor)
          .setDescription(
            `❌ | **There was an error while loading:** ${res.exception?.message || "Unknown error"}`
          ),
      ],
    });
  }

  if (res.loadType === "empty" || !res.tracks || res.tracks.length === 0) {
    if (!player.queue.current && player.queue.tracks.length === 0) {
      await player.destroy("noMatches").catch(() => {});
    }
    return sendResult({
      embeds: [
        new EmbedBuilder()
          .setColor(client.botconfig.EmbedColor)
          .setDescription(`**No matches found for -** \`${query}\``),
      ],
    });
  }

  const embed = new EmbedBuilder().setColor(client.botconfig.EmbedColor);

  if (res.loadType === "playlist") {
    await player.queue.add(res.tracks);
    if (!player.playing && !player.paused) {
      await player.play();
    }

    const totalDuration =
      typeof res.playlist?.duration === "number"
        ? res.playlist.duration
        : res.tracks.reduce((sum, t) => sum + getTrackDuration(t), 0);

    embed
      .setAuthor({
        name: "Playlist added to queue",
        iconURL: client.botconfig.IconURL,
      })
      .setDescription(
        `[${res.playlist?.name || "Playlist"}](${res.playlist?.uri || query})`
      )
      .addFields(
        { name: "Enqueued", value: `\`${res.tracks.length}\` songs`, inline: true },
        {
          name: "Playlist duration",
          value: `\`${formatDuration(totalDuration)}\``,
          inline: true,
        }
      );

    const thumb = res.playlist?.thumbnail || getTrackThumbnail(res.tracks[0]);
    if (thumb) embed.setThumbnail(thumb);

    return sendResult({ content: "", embeds: [embed] });
  }

  // Single track or search result
  const track = res.tracks[0];
  await player.queue.add(track);
  const startedNow = !player.playing && !player.paused;
  if (startedNow) {
    await player.play();
  }

  embed
    .setAuthor({
      name: "Added to queue",
      iconURL: client.botconfig.IconURL,
    })
    .setDescription(`[${getTrackTitle(track)}](${getTrackUri(track)})`)
    .addFields(
      { name: "Author", value: getTrackAuthor(track), inline: true },
      {
        name: "Duration",
        value: `\`${formatDuration(getTrackDuration(track), isTrackStream(track))}\``,
        inline: true,
      }
    );

  if (!startedNow && player.queue.tracks.length > 0) {
    embed.addFields({
      name: "Position in queue",
      value: `\`${player.queue.tracks.length}\``,
      inline: true,
    });
  }

  const thumb = getTrackThumbnail(track);
  if (thumb) embed.setThumbnail(thumb);

  return sendResult({ content: "", embeds: [embed] });
}

module.exports = {
  name: "play",
  description: "Play your favorite songs",
  usage: "[song]",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["p"],
  run: async (client, message, args, ctx) => {
    const query = args.join(" ").trim();
    return handlePlay(client, message, query, message.author, ctx);
  },
  SlashCommand: {
    options: [
      {
        name: "song",
        description: "Song name or URL to play",
        type: ApplicationCommandOptionType.String,
        required: true,
      },
    ],
    run: async (client, interaction, options, ctx) => {
      const query = options.getString("song", true).trim();
      return handlePlay(client, interaction, query, interaction.user, ctx);
    },
  },
};
