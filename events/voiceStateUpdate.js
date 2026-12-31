const { EmbedBuilder } = require("discord.js");
const { setPaused } = require("../util/CommandChecks");

/**
 * @param {import("../structures/DiscordMusicBot")} client
 * @param {import("discord.js").VoiceState} oldState
 * @param {import("discord.js").VoiceState} newState
 */
module.exports = async (client, oldState, newState) => {
  const guildId = newState.guild?.id || oldState.guild?.id;
  if (!guildId) return;

  const player = client.Manager.getPlayer(guildId);
  if (!player) return;

  // Bot was disconnected manually from the voice channel
  if (oldState.id === client.user.id && oldState.channelId && !newState.channelId) {
    await player.destroy("botDisconnected").catch(() => {});
    return;
  }

  // Bot was moved to a different voice channel
  if (
    oldState.id === client.user.id &&
    newState.channelId &&
    newState.channelId !== player.voiceChannelId
  ) {
    player.voiceChannelId = newState.channelId;
  }

  // Bot server-mute toggle pauses/resumes playback
  if (oldState.id === client.user.id) {
    if (newState.serverMute && !oldState.serverMute) {
      await setPaused(player, true).catch(() => {});
      return;
    }
    if (!newState.serverMute && oldState.serverMute) {
      await setPaused(player, false).catch(() => {});
      return;
    }
  }

  if (!player.connected || !player.voiceChannelId) return;

  const oldChannelId = oldState.channelId;
  const newChannelId = newState.channelId;
  if (!oldChannelId && !newChannelId) return;
  if (oldChannelId === newChannelId) return;

  let changeType = null;
  let channel = null;

  if (oldChannelId === player.voiceChannelId && newChannelId !== player.voiceChannelId) {
    changeType = "LEAVE";
    channel = oldState.channel;
  } else if (newChannelId === player.voiceChannelId && oldChannelId !== player.voiceChannelId) {
    changeType = "JOIN";
    channel = newState.channel;
  }

  if (!changeType || !channel) return;

  const humanMembers = channel.members.filter((m) => !m.user.bot);
  const textChannel = client.channels.cache.get(player.textChannelId);

  if (changeType === "JOIN") {
    if (humanMembers.size === 1 && player.paused) {
      await setPaused(player, false).catch(() => {});

      if (textChannel) {
        const resumeEmbed = new EmbedBuilder()
          .setAuthor({
            name: "Resuming paused queue",
            iconURL: client.botconfig.IconURL,
          })
          .setColor(client.botconfig.EmbedColor)
          .setDescription(
            "Resuming playback because someone rejoined the voice channel!"
          );
        await textChannel.send({ embeds: [resumeEmbed] }).catch(() => {});

        const prevMsg = client.nowPlayingMessages.get(guildId);
        if (prevMsg && prevMsg.embeds && prevMsg.embeds[0]) {
          const msg2 = await textChannel
            .send({ embeds: [prevMsg.embeds[0]] })
            .catch(() => null);
          if (msg2) await client.setNowPlayingMessage(guildId, msg2);
        }
      }
    }
  } else if (changeType === "LEAVE") {
    if (humanMembers.size === 0 && !player.paused && player.playing) {
      await setPaused(player, true).catch(() => {});

      if (textChannel) {
        const pauseEmbed = new EmbedBuilder()
          .setAuthor({
            name: "Paused!",
            iconURL: client.botconfig.IconURL,
          })
          .setColor(client.botconfig.EmbedColor)
          .setDescription("The player has been paused because everybody left.");
        await textChannel.send({ embeds: [pauseEmbed] }).catch(() => {});
      }
    }
  }
};
