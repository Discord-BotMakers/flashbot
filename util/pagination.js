const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  MessageFlags,
} = require("discord.js");

/**
 * Button-based pagination compatible with discord.js v14.
 * Works with both Message (prefix commands) and ChatInputCommandInteraction (slash commands).
 *
 * @param {import("discord.js").Message | import("discord.js").ChatInputCommandInteraction} target
 * @param {import("discord.js").EmbedBuilder[]} pages
 * @param {number} [timeout=120000]
 */
module.exports = async (target, pages, timeout = 120000) => {
  if (!target) throw new Error("Target message or interaction is required.");
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error("Pages are not given.");
  }

  const isInteraction = typeof target.isRepliable === "function";
  const author = isInteraction ? target.user : target.author;
  const avatarURL =
    typeof author?.displayAvatarURL === "function"
      ? author.displayAvatarURL()
      : undefined;

  let page = 0;

  const formatPage = (index) =>
    pages[index].setFooter({
      text: `Page ${index + 1}/${pages.length}`,
      iconURL: avatarURL,
    });

  if (pages.length === 1) {
    const payload = { embeds: [formatPage(0)] };
    if (isInteraction) {
      if (target.deferred || target.replied) return target.editReply(payload);
      return target.reply(payload);
    }
    return target.channel.send(payload);
  }

  const buildRow = (disabled = false) =>
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("page_prev")
        .setEmoji("◀️")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId("page_stop")
        .setEmoji("⏹️")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId("page_next")
        .setEmoji("▶️")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled)
    );

  const initialPayload = {
    embeds: [formatPage(page)],
    components: [buildRow(false)],
  };

  let sentMessage;
  if (isInteraction) {
    if (target.deferred || target.replied) {
      sentMessage = await target.editReply(initialPayload);
    } else {
      await target.reply(initialPayload);
      sentMessage = await target.fetchReply();
    }
  } else {
    sentMessage = await target.channel.send(initialPayload);
  }

  if (!sentMessage || typeof sentMessage.createMessageComponentCollector !== "function") {
    return sentMessage;
  }

  const collector = sentMessage.createMessageComponentCollector({
    componentType: ComponentType.Button,
    time: timeout,
  });

  collector.on("collect", async (interaction) => {
    if (author && interaction.user.id !== author.id) {
      await interaction
        .reply({
          content: "Only the user who ran this command can control these buttons.",
          flags: MessageFlags.Ephemeral,
        })
        .catch(() => {});
      return;
    }

    if (interaction.customId === "page_prev") {
      page = page > 0 ? page - 1 : pages.length - 1;
    } else if (interaction.customId === "page_next") {
      page = page + 1 < pages.length ? page + 1 : 0;
    } else if (interaction.customId === "page_stop") {
      collector.stop("stopped");
      await interaction
        .update({
          embeds: [formatPage(page)],
          components: [buildRow(true)],
        })
        .catch(() => {});
      return;
    }

    await interaction
      .update({
        embeds: [formatPage(page)],
        components: [buildRow(false)],
      })
      .catch(() => {});
  });

  collector.on("end", () => {
    sentMessage
      .edit({ components: [buildRow(true)] })
      .catch(() => {});
  });

  return sentMessage;
};
