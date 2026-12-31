const { PermissionFlagsBits } = require("discord.js");

function resolvePermissions(perms) {
  if (!Array.isArray(perms) || perms.length === 0) return [];
  return perms
    .map((p) => (typeof p === "string" ? PermissionFlagsBits[p] : p))
    .filter((p) => p !== undefined);
}

/**
 * @param {import("../structures/DiscordMusicBot")} client
 * @param {import("discord.js").Message} message
 */
module.exports = async (client, message) => {
  if (!message.guild || message.author.bot || message.channel.isDMBased()) return;

  const GuildDB = await client.EnsureGuild(message.guild.id);
  let prefix = GuildDB.prefix || client.botconfig.DefaultPrefix;

  // Support mentioning the bot as a prefix
  const prefixMention = new RegExp(`^<@!?${client.user.id}>\\s*`);
  const mentionMatch = message.content.match(prefixMention);
  if (mentionMatch) {
    prefix = mentionMatch[0];
  }

  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/g);
  const commandName = args.shift()?.toLowerCase();
  if (!commandName) return;

  const cmd =
    client.commands.get(commandName) ||
    client.commands.find(
      (x) => Array.isArray(x.aliases) && x.aliases.includes(commandName)
    );

  if (!cmd) return;

  const botMember = message.guild.members.me;
  const channelPerms = resolvePermissions(cmd.permissions?.channel);
  const memberPerms = resolvePermissions(cmd.permissions?.member);

  const missingBotPerms =
    channelPerms.length > 0 &&
    botMember &&
    !message.channel.permissionsFor(botMember)?.has(channelPerms);

  if (missingBotPerms) {
    return client.sendError(
      message,
      "I am missing required permissions in this channel to run that command."
    );
  }

  const missingMemberPerms =
    memberPerms.length > 0 &&
    !message.channel.permissionsFor(message.member)?.has(memberPerms);

  const missingDJRole =
    cmd.djOnly &&
    GuildDB.DJ &&
    !message.member.permissions.has(PermissionFlagsBits.Administrator) &&
    !message.member.roles.cache.has(GuildDB.DJ);

  if (missingMemberPerms || missingDJRole) {
    const suffix = missingDJRole
      ? " You need the `DJ` role to access this command."
      : "";
    return client.sendError(message, `Missing Permissions!${suffix}`);
  }

  try {
    await cmd.run(client, message, args, { GuildDB });
    client.CommandsRan++;
  } catch (err) {
    client.logger.error(`Command error (${cmd.name}): ${err.stack || err.message}`);
    await client.sendError(
      message,
      "Something went wrong while running this command."
    );
  }
};
