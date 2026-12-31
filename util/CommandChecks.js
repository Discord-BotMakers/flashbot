/**
 * Shared validation helpers for prefix and slash music commands.
 */

function getGuildId(target) {
  return target.guildId || target.guild?.id || null;
}

function getMemberVoiceChannel(target) {
  return target.member?.voice?.channel || null;
}

function getBotVoiceChannel(target) {
  return target.guild?.members?.me?.voice?.channel || null;
}

function getPlayer(client, target) {
  const guildId = getGuildId(target);
  if (!guildId) return null;
  return client.Manager.getPlayer(guildId) || null;
}

function ensureNodeConnected(client, target) {
  const node = client.Manager.nodeManager.nodes.get(client.botconfig.Lavalink.id);
  const anyConnected =
    (node && node.connected) ||
    [...client.Manager.nodeManager.nodes.values()].some((n) => n.connected);

  if (!anyConnected) {
    client.sendTime(target, "❌ | **Lavalink node is not connected.**");
    return false;
  }
  return true;
}

function ensureVoiceChannel(client, target, { requireSame = true } = {}) {
  const memberChannel = getMemberVoiceChannel(target);
  if (!memberChannel) {
    client.sendTime(
      target,
      "❌ | **You must be in a voice channel to use this command!**"
    );
    return null;
  }

  const botChannel = getBotVoiceChannel(target);
  if (requireSame && botChannel && botChannel.id !== memberChannel.id) {
    client.sendTime(
      target,
      `❌ | **You must be in <#${botChannel.id}> to use this command!**`
    );
    return null;
  }

  return memberChannel;
}

function ensurePlayerAndVoice(
  client,
  target,
  { requireCurrent = false, requireQueue = false } = {}
) {
  const player = getPlayer(client, target);
  if (!player) {
    client.sendTime(target, "❌ | **Nothing is playing right now...**");
    return null;
  }

  if (requireCurrent && !player.queue.current) {
    client.sendTime(target, "❌ | **Nothing is playing right now...**");
    return null;
  }

  if (requireQueue && (!player.queue.tracks || player.queue.tracks.length === 0)) {
    client.sendTime(target, "❌ | **The queue is currently empty!**");
    return null;
  }

  const voiceChannel = ensureVoiceChannel(client, target, { requireSame: true });
  if (!voiceChannel) return null;

  return { player, voiceChannel };
}

/**
 * Safely normalizes pause/resume across lavalink-client method shapes.
 */
async function setPaused(player, shouldPause) {
  if (shouldPause) {
    if (typeof player.pause === "function") return player.pause();
  } else {
    if (typeof player.resume === "function") return player.resume();
    if (typeof player.pause === "function") return player.pause(false);
  }
}

module.exports = {
  getGuildId,
  getMemberVoiceChannel,
  getBotVoiceChannel,
  getPlayer,
  ensureNodeConnected,
  ensureVoiceChannel,
  ensurePlayerAndVoice,
  setPaused,
};
