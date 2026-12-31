const { EmbedBuilder, version } = require("discord.js");
const { formatUptime } = require("../util/FormatDuration");

function buildStatsEmbed(client) {
  const duration = formatUptime(client.uptime);
  const ping = Math.round(client.ws.ping);

  return new EmbedBuilder()
    .setColor(client.botconfig.EmbedColor)
    .setTitle(`Stats from \`${client.user.username}\``)
    .addFields(
      { name: ":ping_pong: Ping", value: `┕\`${ping}ms\``, inline: true },
      { name: ":clock1: Uptime", value: `┕\`${duration}\``, inline: true },
      {
        name: ":file_cabinet: Memory",
        value: `┕\`${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2)}mb\``,
        inline: true,
      },
      {
        name: ":homes: Servers",
        value: `┕\`${client.guilds.cache.size}\``,
        inline: true,
      },
      {
        name: ":busts_in_silhouette: Users",
        value: `┕\`${client.users.cache.size}\``,
        inline: true,
      },
      {
        name: ":control_knobs: API Latency",
        value: `┕\`${ping}ms\``,
        inline: true,
      },
      {
        name: ":robot: Version",
        value: `┕\`v${require("../package.json").version}\``,
        inline: true,
      },
      {
        name: ":blue_book: Discord.js",
        value: `┕\`v${version}\``,
        inline: true,
      },
      {
        name: ":green_book: Node",
        value: `┕\`${process.version}\``,
        inline: true,
      }
    );
}

module.exports = {
  name: "stats",
  description: "Get information about the bot",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["about", "ping", "info"],
  run: async (client, message) => {
    return client.replyOrSend(message, { embeds: [buildStatsEmbed(client)] });
  },
  SlashCommand: {
    options: [],
    run: async (client, interaction) => {
      return client.replyOrSend(interaction, {
        embeds: [buildStatsEmbed(client)],
      });
    },
  },
};
