const { PermissionFlagsBits, PermissionsBitField } = require("discord.js");
const api = require("express").Router();
const {
  getBotClient,
  fetchRemoteBotApi,
} = require("../../structures/BotBridge");

let config;
try {
  config = require("../../dev-config");
} catch {
  config = require("../../botconfig");
}

api.get("/", async (req, res) => {
  if (!req.user) return res.send({});

  const client = getBotClient();
  let guildIdSet = null;

  if (client && client.Ready) {
    guildIdSet = new Set(client.guilds.cache.keys());
  } else {
    const remote = await fetchRemoteBotApi("/api/internal/guilds", config);
    if (remote && Array.isArray(remote.guildIds)) {
      guildIdSet = new Set(remote.guildIds);
    }
  }

  const rawGuilds = Array.isArray(req.user.guilds) ? req.user.guilds : [];
  const guilds = rawGuilds.map((g) => {
    const perms = new PermissionsBitField(BigInt(g.permissions || 0));
    return {
      ...g,
      hasPerms: perms.has(PermissionFlagsBits.ManageGuild, true),
      inGuild: guildIdSet ? guildIdSet.has(g.id) : false,
    };
  });

  return res.send({
    user: {
      ...req.user,
      guilds,
    },
  });
});

module.exports = api;
