/**
 * @param {import("../structures/DiscordMusicBot")} client
 * @param {import("discord.js").Guild} guild
 */
module.exports = async (client, guild) => {
  await client.EnsureGuild(guild.id);
  if (!client.botconfig.GlobalSlashCommands) {
    await require("../util/RegisterSlashCommands")(client, guild.id);
  }
};
