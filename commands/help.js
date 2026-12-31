const {
  ApplicationCommandOptionType,
  Colors,
  EmbedBuilder,
} = require("discord.js");

async function handleHelp(client, target, cmdQuery, { GuildDB }) {
  const prefix = GuildDB?.prefix || client.botconfig.DefaultPrefix;

  if (!cmdQuery) {
    const commandLines = client.commands.map(
      (cmd) =>
        `\`${prefix}${cmd.name}${cmd.usage ? " " + cmd.usage : ""}\` - ${
          cmd.description
        }`
    );

    const embed = new EmbedBuilder()
      .setAuthor({
        name: `Commands of ${client.user.username}`,
        iconURL: client.botconfig.IconURL,
      })
      .setColor(client.botconfig.EmbedColor)
      .setFooter({
        text: `To get info on each command type ${prefix}help [Command] | Have a nice day!`,
      })
      .setDescription(
        `${commandLines.join("\n")}\n\nDiscord Music Bot Version: v${
          require("../package.json").version
        }\n[✨ Support Server](${client.botconfig.SupportServer}) | [GitHub](https://github.com/a-random-coder-guy) | By [ThatLofiKid#4582](https://thatlofikid.carrd.co/)`
      );

    return client.replyOrSend(target, { embeds: [embed] });
  }

  const normalized = cmdQuery.toLowerCase();
  const cmd =
    client.commands.get(normalized) ||
    client.commands.find(
      (x) => Array.isArray(x.aliases) && x.aliases.includes(normalized)
    );

  if (!cmd) {
    return client.sendTime(target, "❌ | Unable to find that command!");
  }

  const aliases =
    Array.isArray(cmd.aliases) && cmd.aliases.length > 0
      ? `\`${cmd.aliases.join(", ")}\``
      : "None";

  const memberPerms =
    cmd.permissions?.member?.length > 0
      ? cmd.permissions.member.join(", ")
      : "None";
  const botPerms =
    cmd.permissions?.channel?.length > 0
      ? cmd.permissions.channel.join(", ")
      : "None";

  const embed = new EmbedBuilder()
    .setAuthor({
      name: `Command: ${cmd.name}`,
      iconURL: client.botconfig.IconURL,
    })
    .setDescription(cmd.description)
    .setColor(Colors.Green)
    .addFields(
      { name: "Aliases", value: aliases, inline: true },
      {
        name: "Usage",
        value: `\`${prefix}${cmd.name}${cmd.usage ? " " + cmd.usage : ""}\``,
        inline: true,
      },
      {
        name: "Permissions",
        value: `Member: ${memberPerms}\nBot: ${botPerms}`,
        inline: true,
      }
    )
    .setFooter({ text: `Prefix - ${prefix}` });

  return client.replyOrSend(target, { embeds: [embed] });
}

module.exports = {
  name: "help",
  description: "Information about the bot",
  usage: "[command]",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["command", "commands", "cmd"],
  run: async (client, message, args, ctx) =>
    handleHelp(client, message, args[0], ctx),
  SlashCommand: {
    options: [
      {
        name: "command",
        description: "Get information on a specific command",
        type: ApplicationCommandOptionType.String,
        required: false,
      },
    ],
    run: async (client, interaction, options, ctx) =>
      handleHelp(client, interaction, options.getString("command"), ctx),
  },
};
