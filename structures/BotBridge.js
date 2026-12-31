const { formatDuration } = require("../util/FormatDuration");
const {
  getTrackDuration,
  isTrackStream,
  serializeTrack,
} = require("../util/TrackHelpers");

let activeClient = null;

function setBotClient(client) {
  activeClient = client;
}

function getBotClient() {
  return activeClient;
}

function getDashboardStats(client = activeClient) {
  if (!client || !client.Ready) {
    return {
      commands: 0,
      users: 0,
      guilds: 0,
      songs: 0,
      botOnline: false,
    };
  }

  return {
    commands: client.CommandsRan || 0,
    users: client.users?.cache?.size || 0,
    guilds: client.guilds?.cache?.size || 0,
    songs: client.SongsPlayed || 0,
    botOnline: true,
  };
}

async function getServerStatus(serverId, client = activeClient, fallbackPrefix = ".") {
  if (!client || !client.Ready) {
    return {
      queue: 0,
      songsLoop: "Disabled",
      queueLoop: "Disabled",
      prefix: fallbackPrefix,
      bar: false,
      maxDuration: false,
      position: false,
      nowPlaying: false,
      botOnline: false,
    };
  }

  const guild = client.guilds.cache.get(serverId);
  if (!guild) {
    return { error: "Unable to find that server", botOnline: true, inGuild: false };
  }

  const guildDB = await client.GetGuild(guild.id);
  const prefix = guildDB ? guildDB.prefix : client.botconfig.DefaultPrefix;
  const player = client.Manager.getPlayer(guild.id);

  if (!player) {
    return {
      queue: 0,
      songsLoop: "Disabled",
      queueLoop: "Disabled",
      prefix,
      bar: false,
      maxDuration: false,
      position: false,
      nowPlaying: false,
      botOnline: true,
      inGuild: true,
    };
  }

  const current = player.queue.current;
  const duration = current ? getTrackDuration(current) : 0;
  const stream = current ? isTrackStream(current) : false;

  return {
    queue: player.queue.tracks ? player.queue.tracks.length : 0,
    songsLoop: player.repeatMode === "track" ? "Enabled" : "Disabled",
    queueLoop: player.repeatMode === "queue" ? "Enabled" : "Disabled",
    prefix,
    bar: current
      ? client.ProgressBar(player.position, duration, 20).Bar
      : false,
    maxDuration: current ? formatDuration(duration, stream) : false,
    position: current ? formatDuration(player.position) : false,
    nowPlaying: serializeTrack(current),
    botOnline: true,
    inGuild: true,
  };
}

async function fetchRemoteBotApi(pathname, config) {
  const baseUrl = (config?.BotApiURL || "").replace(/\/+$/, "");
  if (!baseUrl) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const headers = {};
    if (config.BotApiSecret) {
      headers["x-bot-api-secret"] = config.BotApiSecret;
    }

    const res = await fetch(`${baseUrl}${pathname}`, {
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  setBotClient,
  getBotClient,
  getDashboardStats,
  getServerStatus,
  fetchRemoteBotApi,
};
