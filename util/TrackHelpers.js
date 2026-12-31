/**
 * Helpers for reading metadata safely from Lavalink v4 / lavalink-client track objects.
 */

function getTrackInfo(track) {
  if (!track) return {};
  return track.info || track;
}

function getTrackTitle(track) {
  return getTrackInfo(track).title || "Unknown Title";
}

function getTrackAuthor(track) {
  return getTrackInfo(track).author || "Unknown Author";
}

function getTrackUri(track) {
  return getTrackInfo(track).uri || "https://discord.com";
}

function getTrackDuration(track) {
  const info = getTrackInfo(track);
  if (typeof info.duration === "number") return info.duration;
  if (typeof info.length === "number") return info.length;
  return 0;
}

function isTrackStream(track) {
  return Boolean(getTrackInfo(track).isStream);
}

function isTrackSeekable(track) {
  const info = getTrackInfo(track);
  return info.isSeekable !== false && !info.isStream;
}

function getTrackIdentifier(track) {
  return getTrackInfo(track).identifier || "";
}

function getTrackThumbnail(track) {
  const info = getTrackInfo(track);
  if (info.artworkUrl) return info.artworkUrl;
  if (info.sourceName === "youtube" && info.identifier) {
    return `https://img.youtube.com/vi/${info.identifier}/mqdefault.jpg`;
  }
  if (info.identifier && /^[a-zA-Z0-9_-]{11}$/.test(info.identifier)) {
    return `https://img.youtube.com/vi/${info.identifier}/mqdefault.jpg`;
  }
  return null;
}

function getTrackRequester(track) {
  return track && track.requester ? track.requester : null;
}

function formatRequesterMention(requester) {
  if (!requester) return "Unknown";
  if (requester.id) return `<@${requester.id}>`;
  if (typeof requester === "string") return requester;
  return requester.username || requester.tag || "Unknown";
}

function formatRequesterTag(requester) {
  if (!requester) return "Unknown";
  if (requester.tag) return requester.tag;
  if (requester.username) return requester.username;
  if (typeof requester === "string") return requester;
  return "Unknown";
}

function getRequesterAvatar(requester) {
  if (!requester) return undefined;
  if (typeof requester.displayAvatarURL === "function") {
    return requester.displayAvatarURL();
  }
  return requester.avatarURL || undefined;
}

function getQueueTotalDuration(player) {
  if (!player || !player.queue) return 0;
  if (
    player.queue.utils &&
    typeof player.queue.utils.totalDuration === "function"
  ) {
    return player.queue.utils.totalDuration();
  }
  const current = player.queue.current ? getTrackDuration(player.queue.current) : 0;
  const tracks = Array.isArray(player.queue.tracks) ? player.queue.tracks : [];
  return tracks.reduce((acc, t) => acc + getTrackDuration(t), current);
}

/**
 * Normalizes a queue/player track summary for Socket.IO / dashboard JSON responses.
 */
function serializeTrack(track) {
  if (!track) return false;
  return {
    title: getTrackTitle(track),
    author: getTrackAuthor(track),
    uri: getTrackUri(track),
    duration: getTrackDuration(track),
    isStream: isTrackStream(track),
    thumbnail: getTrackThumbnail(track),
    requester: formatRequesterTag(getTrackRequester(track)),
  };
}

module.exports = {
  getTrackInfo,
  getTrackTitle,
  getTrackAuthor,
  getTrackUri,
  getTrackDuration,
  isTrackStream,
  isTrackSeekable,
  getTrackIdentifier,
  getTrackThumbnail,
  getTrackRequester,
  formatRequesterMention,
  formatRequesterTag,
  getRequesterAvatar,
  getQueueTotalDuration,
  serializeTrack,
};
