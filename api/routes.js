const api = require("express").Router();
const { join } = require("path");
const fs = require("fs");
const Auth = require("./Middlewares/Auth");
const {
  getBotClient,
  getDashboardStats,
  getServerStatus,
  fetchRemoteBotApi,
} = require("../structures/BotBridge");

let config;
try {
  config = require("../dev-config");
} catch {
  config = require("../botconfig");
}

const requireBotSecret = (req, res, next) => {
  if (!config.BotApiSecret) return next();
  if (req.headers["x-bot-api-secret"] !== config.BotApiSecret) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  return next();
};

const commandsDir = join(__dirname, "..", "commands");
const commands = [];

if (fs.existsSync(commandsDir)) {
  const files = fs.readdirSync(commandsDir).filter((f) => f.endsWith(".js"));
  for (const file of files) {
    try {
      const cmd = require(join(commandsDir, file));
      if (!cmd.name || !cmd.description || !cmd.run) continue;
      commands.push({
        name: cmd.name,
        aliases: cmd.aliases,
        usage: cmd.usage,
        description: cmd.description,
      });
    } catch (err) {
      console.error(`Failed to load command metadata for ${file}:`, err.message);
    }
  }
}

api.get("/", (req, res) => {
  res.sendFile(join(__dirname, "..", "views", "index.html"));
});

api.get("/dashboard", Auth, (req, res) => {
  res.sendFile(join(__dirname, "..", "views", "dashboard.html"));
});

api.get("/servers", Auth, (req, res) => {
  res.sendFile(join(__dirname, "..", "views", "servers.html"));
});

api.get("/servers/:id", Auth, (req, res) => {
  const guilds = Array.isArray(req.user?.guilds) ? req.user.guilds : [];
  if (!guilds.find((x) => x.id === req.params.id)) {
    return res.redirect("/servers");
  }
  return res.sendFile(join(__dirname, "..", "views", "server.html"));
});

api.get("/api/health", (req, res) => {
  const client = getBotClient();
  res.json({
    ok: true,
    mode: process.env.VERCEL ? "vercel-serverless" : "node-server",
    botConnected: Boolean(client && client.Ready),
  });
});

api.get("/api/info", (req, res) => {
  res.send({
    ClientID: config.ClientID,
    Permissions: config.Permissions,
    Scopes: ["applications.commands"],
    Website: config.Website,
    CallbackURL: config.CallbackURL,
  });
});

api.get("/api/commands", (req, res) => {
  res.send({ commands });
});

// Public dashboard stats endpoint (used by REST polling fallback on Vercel)
api.get("/api/stats", async (req, res) => {
  const client = getBotClient();
  if (client) {
    return res.json(getDashboardStats(client));
  }
  const remote = await fetchRemoteBotApi("/api/internal/stats", config);
  if (remote) return res.json(remote);
  return res.json(getDashboardStats(null));
});

// Authenticated per-server status endpoint (used by REST polling fallback on Vercel)
api.get("/api/server/:id", Auth, async (req, res) => {
  const guilds = Array.isArray(req.user?.guilds) ? req.user.guilds : [];
  if (!guilds.find((x) => x.id === req.params.id)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const client = getBotClient();
  if (client) {
    const status = await getServerStatus(
      req.params.id,
      client,
      config.DefaultPrefix
    );
    return res.status(status.error ? 404 : 200).json(status);
  }

  const remote = await fetchRemoteBotApi(
    `/api/internal/server/${encodeURIComponent(req.params.id)}`,
    config
  );
  if (remote) return res.json(remote);

  return res.json(
    await getServerStatus(req.params.id, null, config.DefaultPrefix)
  );
});

// Internal bridge endpoints exposed by the persistent bot process for Vercel dashboard polling
api.get("/api/internal/stats", requireBotSecret, (req, res) => {
  return res.json(getDashboardStats(getBotClient()));
});

api.get("/api/internal/guilds", requireBotSecret, (req, res) => {
  const client = getBotClient();
  if (!client || !client.Ready) return res.json({ guildIds: [] });
  return res.json({ guildIds: [...client.guilds.cache.keys()] });
});

api.get("/api/internal/server/:id", requireBotSecret, async (req, res) => {
  const status = await getServerStatus(
    req.params.id,
    getBotClient(),
    config.DefaultPrefix
  );
  return res.status(status.error ? 404 : 200).json(status);
});

api.get("/logout", (req, res, next) => {
  if (!req.user) return res.redirect("/");
  req.logout((err) => {
    if (err) return next(err);
    return res.redirect("/");
  });
});

module.exports = api;
