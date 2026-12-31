/**
 * Forward raw Discord gateway voice packets to Lavalink v4 Manager.
 * @param {import("../structures/DiscordMusicBot")} client
 * @param {any} data
 */
module.exports = (client, data) => {
  client.Manager.sendRawData(data);
};
