const fs = require("fs");
const path = require("path");
const { REST, Routes } = require("discord.js");

function collectSlashCommands(client) {
  const commandsDir = path.join(__dirname, "..", "commands");
  const payload = [];

  if (!fs.existsSync(commandsDir)) return payload;

  const files = fs.readdirSync(commandsDir).filter((f) => f.endsWith(".js"));
  for (const file of files) {
    const cmd = require(path.join(commandsDir, file));
    if (!cmd.SlashCommand || !cmd.SlashCommand.run) continue;

    if (cmd.SlashCommand.data && typeof cmd.SlashCommand.data.toJSON === "function") {
      payload.push(cmd.SlashCommand.data.toJSON());
      continue;
    }

    payload.push({
      name: cmd.name,
      description: cmd.description,
      options: Array.isArray(cmd.SlashCommand.options)
        ? cmd.SlashCommand.options
        : [],
    });
  }

  return payload;
}

/**
 * Bulk-registers slash commands for a specific guild or globally using Discord REST v10.
 *
 * @param {import("../structures/DiscordMusicBot")} client
 * @param {string | null} [guildId=null]
 */
module.exports = async (client, guildId = null) => {
  const commands = collectSlashCommands(client);
  if (commands.length === 0) return;

  const rest = new REST({ version: "10" }).setToken(client.botconfig.Token);
  const clientId = client.user?.id || client.botconfig.ClientID;

  try {
    if (guildId) {
      client.log(`Registering ${commands.length} slash commands for guild ${guildId}`);
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
        body: commands,
      });
      client.log(`[Slash Commands] Registered for guild ${guildId}`);
    } else {
      client.log(`Registering ${commands.length} global slash commands`);
      await rest.put(Routes.applicationCommands(clientId), {
        body: commands,
      });
      client.log(`[Slash Commands] Registered globally`);
    }
  } catch (err) {
    client.logger.error(
      `[Slash Commands] Failed to register${guildId ? ` for guild ${guildId}` : " globally"}: ${err.message}`
    );
  }
};
