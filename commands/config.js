const {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
} = require("discord.js");

module.exports = {
  name: "config",
  description: "Edit the bot settings",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: ["Administrator"],
  },
  aliases: ["conf"],
  run: async (client, message, args, { GuildDB }) => {
    const configEmbed = new EmbedBuilder()
      .setAuthor({
        name: "Server Config",
        iconURL: client.botconfig.IconURL,
      })
      .setColor(client.botconfig.EmbedColor)
      .addFields(
        { name: "Prefix", value: `\`${GuildDB.prefix}\``, inline: true },
        {
          name: "DJ Role",
          value: GuildDB.DJ ? `<@&${GuildDB.DJ}>` : "Not Set",
          inline: true,
        }
      )
      .setDescription("What would you like to edit?");

    const row = (disabled = false) =>
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("config_prefix")
          .setLabel("Server Prefix")
          .setStyle(ButtonStyle.Primary)
          .setDisabled(disabled),
        new ButtonBuilder()
          .setCustomId("config_dj")
          .setLabel("DJ Role")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(disabled)
      );

    const configMsg = await message.channel.send({
      embeds: [configEmbed],
      components: [row(false)],
    });

    let choice;
    try {
      choice = await configMsg.awaitMessageComponent({
        componentType: ComponentType.Button,
        filter: (i) => i.user.id === message.author.id,
        time: 30_000,
      });
    } catch {
      await configMsg.edit({ components: [row(true)] }).catch(() => {});
      return client.sendTime(
        message,
        "❌ | **You took too long to respond. Run the command again to edit settings!**"
      );
    }

    await choice.update({ components: [row(true)] }).catch(() => {});

    if (choice.customId === "config_prefix") {
      await client.sendTime(
        message.channel,
        "What do you want to change the prefix to?"
      );
      let collected;
      try {
        collected = await message.channel.awaitMessages({
          filter: (m) => m.author.id === message.author.id,
          max: 1,
          time: 30_000,
          errors: ["time"],
        });
      } catch {
        return client.sendTime(message.channel, "You took too long to respond.");
      }

      const prefix = collected.first().content.trim();
      if (!prefix) {
        return client.sendTime(message.channel, "❌ | **Prefix cannot be empty.**");
      }

      await client.database.guild.set(message.guild.id, {
        prefix,
        DJ: GuildDB.DJ,
      });

      return client.sendTime(
        message.channel,
        `✅ | Successfully saved guild prefix as \`${prefix}\``
      );
    }

    await client.sendTime(
      message.channel,
      "Please mention the role you want `DJ` members to have."
    );
    let collected;
    try {
      collected = await message.channel.awaitMessages({
        filter: (m) => m.author.id === message.author.id,
        max: 1,
        time: 30_000,
        errors: ["time"],
      });
    } catch {
      return client.sendTime(message.channel, "You took too long to respond.");
    }

    const role = collected.first().mentions.roles.first();
    if (!role) {
      return client.sendTime(
        message.channel,
        "❌ | **Please mention a valid role to set as the DJ role.**"
      );
    }

    await client.database.guild.set(message.guild.id, {
      prefix: GuildDB.prefix,
      DJ: role.id,
    });

    return client.sendTime(
      message.channel,
      `✅ | Successfully saved DJ role as <@&${role.id}>`
    );
  },

  SlashCommand: {
    options: [
      {
        name: "prefix",
        description: "Check or change the bot's prefix",
        type: ApplicationCommandOptionType.Subcommand,
        options: [
          {
            name: "symbol",
            description: "New prefix for this server",
            type: ApplicationCommandOptionType.String,
            required: false,
          },
        ],
      },
      {
        name: "dj",
        description: "Check or change the DJ role",
        type: ApplicationCommandOptionType.Subcommand,
        options: [
          {
            name: "role",
            description: "Role to set as DJ",
            type: ApplicationCommandOptionType.Role,
            required: false,
          },
        ],
      },
    ],
    run: async (client, interaction, options, { GuildDB }) => {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({
          content: "❌ | You need the **Administrator** permission to use this command.",
          flags: MessageFlags.Ephemeral,
        });
      }

      const subcommand = options.getSubcommand();

      if (subcommand === "prefix") {
        const prefix = options.getString("symbol");
        if (prefix) {
          await client.database.guild.set(interaction.guildId, {
            prefix,
            DJ: GuildDB.DJ,
          });
          return client.sendTime(
            interaction,
            `✅ | The prefix has now been set to \`${prefix}\``
          );
        }
        return client.sendTime(
          interaction,
          `The prefix of this server is \`${GuildDB.prefix}\``
        );
      }

      if (subcommand === "dj") {
        const role = options.getRole("role");
        if (role) {
          await client.database.guild.set(interaction.guildId, {
            prefix: GuildDB.prefix,
            DJ: role.id,
          });
          return client.sendTime(
            interaction,
            `✅ | Successfully changed the DJ role of this server to <@&${role.id}>`
          );
        }

        return client.sendTime(
          interaction,
          GuildDB.DJ
            ? `The DJ role of this server is <@&${GuildDB.DJ}>`
            : "No DJ role is currently set for this server."
        );
      }
    },
  },
};
