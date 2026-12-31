const PRESENCE_TYPES = {
  PLAYING: "Playing",
  STREAMING: "Streaming",
  LISTENING: "Listening",
  WATCHING: "Watching",
  CUSTOM: "Custom",
  COMPETING: "Competing",
};

const rawPresenceType = process.env.PRESENCE_TYPE || "Listening";
const normalizedPresenceType =
  PRESENCE_TYPES[rawPresenceType.toUpperCase()] || rawPresenceType;

const parseBool = (value, fallback) => {
  if (value === undefined || value === "") return fallback;
  return String(value).toLowerCase() === "true";
};

const parseIntEnv = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

module.exports = {
  Admins: ["ThatLofiKid#4582", "UserID"],
  ExpressServer: parseBool(
    process.env.EXPRESS_SERVER,
    Boolean(process.env.RENDER || process.env.PORT)
  ),
  DefaultPrefix: process.env.PREFIX || process.env.Prefix || ".",
  Port: parseIntEnv(process.env.PORT, 3000),
  SupportServer:
    process.env.SUPPORT_SERVER || "https://discord.com/invite/k8cyNh4ens",
  Token: process.env.DISCORD_TOKEN || process.env.Token || "",
  ClientID:
    process.env.DISCORD_CLIENT_ID ||
    process.env.Discord_ClientID ||
    "870694325095387196",
  ClientSecret:
    process.env.DISCORD_CLIENT_SECRET || process.env.Discord_ClientSecret || "",
  Scopes: ["identify", "guilds"],
  InviteScopes: ["bot", "applications.commands"],
  ServerDeafen: parseBool(process.env.SERVER_DEAFEN, true),
  DefaultVolume: parseIntEnv(process.env.DEFAULT_VOLUME, 88),
  CallbackURL: process.env.CALLBACK_URL || "/api/callback",
  "24/7": parseBool(process.env.STAY_24_7, true),
  CookieSecret: process.env.COOKIE_SECRET || "change-me-in-production",
  IconURL:
    process.env.ICON_URL ||
    "https://cdn.discordapp.com/app-icons/870694325095387196/4a7783cd1e89f667b8a3e72701f0189e.png?size=128",
  EmbedColor: process.env.EMBED_COLOR || "#FF0000",
  Permissions: "36700160",
  Website:
    process.env.WEBSITE ||
    process.env.Website ||
    process.env.RENDER_EXTERNAL_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "https://discordbotlist.com/bots/flashmusic"),
  CookieSecure: parseBool(
    process.env.COOKIE_SECURE,
    Boolean(process.env.VERCEL || process.env.RENDER)
  ),
  BotApiURL: process.env.BOT_API_URL || "",
  BotApiSecret: process.env.BOT_API_SECRET || "",
  GlobalSlashCommands: parseBool(process.env.GLOBAL_SLASH_COMMANDS, false),

  Presence: {
    status: process.env.PRESENCE_STATUS || "online",
    name: process.env.PRESENCE_NAME || "lofi || .help",
    type: normalizedPresenceType,
  },
};
