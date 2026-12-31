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
  Admins: ["ThatLofiKid#4582", "UserID"], // Admins of the bot
  ExpressServer: parseBool(process.env.EXPRESS_SERVER, false), // Whether to run the web dashboard server
  DefaultPrefix: process.env.PREFIX || process.env.Prefix || ".", // Default prefix, server admins can override
  Port: parseIntEnv(process.env.PORT, 3000), // Port for the web server
  SupportServer:
    process.env.SUPPORT_SERVER || "https://discord.com/invite/k8cyNh4ens",
  Token: process.env.DISCORD_TOKEN || process.env.Token || "", // Set via .env or environment variable
  ClientID:
    process.env.DISCORD_CLIENT_ID ||
    process.env.Discord_ClientID ||
    "870694325095387196",
  ClientSecret:
    process.env.DISCORD_CLIENT_SECRET || process.env.Discord_ClientSecret || "",
  Scopes: ["identify", "guilds"], // OAuth2 scopes for dashboard login
  InviteScopes: ["bot", "applications.commands"], // OAuth2 scopes for bot invite URL
  ServerDeafen: parseBool(process.env.SERVER_DEAFEN, true), // Keep bot self-deafened in VC
  DefaultVolume: parseIntEnv(process.env.DEFAULT_VOLUME, 88), // 1 - 100
  CallbackURL: process.env.CALLBACK_URL || "/api/callback",
  "24/7": parseBool(process.env.STAY_24_7, true), // Keep bot in VC when queue ends
  CookieSecret: process.env.COOKIE_SECRET || "change-me-in-production",
  IconURL:
    process.env.ICON_URL ||
    "https://cdn.discordapp.com/app-icons/870694325095387196/4a7783cd1e89f667b8a3e72701f0189e.png?size=128",
  EmbedColor: process.env.EMBED_COLOR || "#FF0000",
  Permissions: "36700160", // Connect, Speak, ViewChannel, SendMessages, EmbedLinks, ReadMessageHistory, UseVAD, CreateInstantInvite (override via env)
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
  // Optional remote bot backend URL for Vercel dashboard deployments
  BotApiURL: process.env.BOT_API_URL || "",
  BotApiSecret: process.env.BOT_API_SECRET || "",
  GlobalSlashCommands: parseBool(process.env.GLOBAL_SLASH_COMMANDS, false),

  Presence: {
    status: process.env.PRESENCE_STATUS || "online", // online, idle, dnd, invisible
    name: process.env.PRESENCE_NAME || "lofi || .help",
    type: normalizedPresenceType, // Playing, Streaming, Listening, Watching, Custom, Competing
  },

  // Lavalink v4 node settings (Spotify/Apple/Deezer are handled server-side by LavaSrc plugin)
  Lavalink: {
    id: process.env.LAVALINK_ID || "Main",
    host: process.env.LAVALINK_HOST || "localhost",
    port: parseIntEnv(process.env.LAVALINK_PORT, 2333),
    pass: process.env.LAVALINK_PASSWORD || "youshallnotpass",
    secure: parseBool(process.env.LAVALINK_SECURE, false),
    searchPlatform: process.env.DEFAULT_SEARCH_PLATFORM || "ytsearch",
  },
};
