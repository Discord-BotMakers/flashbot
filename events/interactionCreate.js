const { MessageFlags, PermissionFlagsBits } = require("discord.js");

function resolvePermissions(perms) {
  if (!Array.isArray(perms) || perms.length === 0) return [];
  return perms
    .map((p) => (typeof p === "string" ? PermissionFlagsBits[p] : p))
    .filter((p) => p !== undefined);
}

/**
 * @param {import("../structures/DiscordMusicBot")} client
 * @param {import("discord.js").Interaction} interaction
 */
module.exports = async (client, interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (!interaction.inGuild() || !interaction.guild) {
    return interaction
      .reply({
        content: "This command can only be used inside a server.",
        flags: MessageFlags.Ephemeral,
      })
      .catch(() => {});
  }

  const GuildDB = await client.EnsureGuild(interaction.guildId);
  const commandName = interaction.commandName.toLowerCase();
  const cmd = client.commands.get(commandName);

  if (!cmd || !cmd.SlashCommand || !cmd.SlashCommand.run) {
    return interaction
      .reply({
        content: "That command is not available right now.",
        flags: MessageFlags.Ephemeral,
      })
      .catch(() => {});
  }

  const botMember = interaction.guild.members.me;
  const channelPerms = resolvePermissions(cmd.permissions?.channel);
  const memberPerms = resolvePermissions(cmd.permissions?.member);

  if (
    channelPerms.length > 0 &&
    botMember &&
    interaction.channel &&
    !interaction.channel.permissionsFor(botMember)?.has(channelPerms)
  ) {
    return client.sendError(
      interaction,
      "I am missing required permissions in this channel to run that command."
    );
  }

  const missingMemberPerms =
    memberPerms.length > 0 &&
    !interaction.memberPermissions?.has(memberPerms);

  const missingDJRole =
    cmd.djOnly &&
    GuildDB.DJ &&
    !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) &&
    !interaction.member?.roles?.cache?.has(GuildDB.DJ);

  if (missingMemberPerms || missingDJRole) {
    const suffix = missingDJRole
      ? " You need the `DJ` role to access this command."
      : "";
    return client.sendError(interaction, `Missing Permissions!${suffix}`);
  }

  try {
    await cmd.SlashCommand.run(client, interaction, interaction.options, {
      GuildDB,
    });
    client.CommandsRan++;
  } catch (err) {
    client.logger.error(
      `Slash command error (${cmd.name}): ${err.stack || err.message}`
    );
    await client.sendError(
      interaction,
      "Something went wrong while running this command."
    );
  }
};
