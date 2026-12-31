const { Colors, EmbedBuilder } = require("discord.js");

function buildInviteEmbed(client) {
  const scopes = encodeURIComponent(
    (client.botconfig.InviteScopes || ["bot", "applications.commands"]).join(" ")
  );
  const url = `https://discord.com/oauth2/authorize?client_id=${client.botconfig.ClientID}&permissions=${client.botconfig.Permissions}&scope=${scopes}`;

  return new EmbedBuilder()
    .setAuthor({
      name: `Invite ${client.user.tag} to your server!`,
      iconURL: client.user.displayAvatarURL(),
    })
    .setColor(Colors.Blue)
    .setDescription(`You can invite me by clicking [here](${url})`);
}

module.exports = {
  name: "invite",
  description: "To invite me to your server",
  usage: "",
  permissions: {
    channel: ["ViewChannel", "SendMessages", "EmbedLinks"],
    member: [],
  },
  aliases: ["inv"],
  run: async (client, message) => {
    return client.replyOrSend(message, { embeds: [buildInviteEmbed(client)] });
  },
  SlashCommand: {
    options: [],
    run: async (client, interaction) => {
      return client.replyOrSend(interaction, {
        embeds: [buildInviteEmbed(client)],
      });
    },
  },
};
