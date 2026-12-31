const {
  Client,
  Collection,
  Colors,
  EmbedBuilder,
  GatewayIntentBits,
  Partials,
} = require("discord.js");
const { LavalinkManager } = require("lavalink-client");
const { Server } = require("socket.io");
const http = require("http");
const fs = require("fs");
const path = require("path");
const Express = require("express");
const Logger = require("./Logger");
const GuildStore = require("./GuildStore");
const { setBotClient } = require("./BotBridge");
const { formatDuration } = require("../util/FormatDuration");
const {
  getTrackTitle,
  getTrackUri,
  getTrackDuration,
  isTrackStream,
  getTrackThumbnail,
  formatRequesterMention,
} = require("../util/TrackHelpers");

class DiscordMusicBot extends Client {
  constructor(props = {}) {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.MessageContent,
      ],
      partials: [Partials.Channel],
      ...props,
    });

    this.commands = new Collection();
    this.connections = new Map();
    this.nowPlayingMessages = new Map();
    this.CommandsRan = 0;
    this.SongsPlayed = 0;
    this.Ready = false;

    this.database = {
      guild: new GuildStore("guild.json"),
    };
    this.logger = new Logger(path.join(__dirname, "..", "Logs.log"));

    try {
      this.botconfig = require("../dev-config");
    } catch {
      this.botconfig = require("../botconfig");
    }

    if (!this.botconfig.Token) {
      throw new Error(
        "DISCORD_TOKEN is missing. Set it in .env or environment variables (see .env.example)."
      );
    }

    // Utils
    this.ProgressBar = require("../util/ProgressBar");
    this.Pagination = require("../util/pagination");
    this.FormatDuration = formatDuration;
    this.ParseHumanTime = (str) => {
      try {
        return require("../util/TimeString")(str);
      } catch {
        return false;
      }
    };

    // Load commands and events
    this.LoadCommands();
    this.LoadEvents();

    // Web server & Socket.IO
    setBotClient(this);
    this.server = Express();
    this.server.set("trust proxy", 1);
    this.http = http.createServer(this.server);
    this.server.use("/", require("../api"));
    this.io = new Server(this.http);
    require("../api/socket")(this.io);

    // Lavalink v4 Manager
    this.Manager = new LavalinkManager({
      nodes: [
        {
          id: this.botconfig.Lavalink.id,
          host: this.botconfig.Lavalink.host,
          port: this.botconfig.Lavalink.port,
          authorization: this.botconfig.Lavalink.pass,
          secure: this.botconfig.Lavalink.secure,
        },
      ],
      sendToShard: (guildId, payload) => {
        const guild = this.guilds.cache.get(guildId);
        if (guild) guild.shard.send(payload);
      },
      autoSkip: true,
      client: {
        id: this.botconfig.ClientID,
        username: "FlashMusic",
      },
      playerOptions: {
        onEmptyQueue: {
          destroyAfterMs: this.botconfig["24/7"] ? null : 30_000,
        },
        defaultSearchPlatform: this.botconfig.Lavalink.searchPlatform || "ytsearch",
      },
    });

    this._bindLavalinkEvents();
  }

  _bindLavalinkEvents() {
    this.Manager.nodeManager
      .on("connect", (node) => {
        this.log(`Lavalink: Node ${node.id} connected`);
      })
      .on("disconnect", (node, reason) => {
        this.log(
          `Lavalink: Node ${node.id} disconnected (${reason?.reason || "unknown"})`
        );
      })
      .on("error", (node, error) => {
        this.logger.error(
          `Lavalink: Node ${node.id} had an error: ${error?.message || error}`
        );
      });

    this.Manager
      .on("trackStart", async (player, track) => {
        this.SongsPlayed++;
        const channel = this.channels.cache.get(player.textChannelId);
        if (!channel) return;

        const embed = new EmbedBuilder()
          .setAuthor({
            name: "Now playing ♪",
            iconURL: this.botconfig.IconURL,
          })
          .setDescription(`[${getTrackTitle(track)}](${getTrackUri(track)})`)
          .addFields(
            {
              name: "Requested by",
              value: formatRequesterMention(track.requester),
              inline: true,
            },
            {
              name: "Duration",
              value: `\`${formatDuration(
                getTrackDuration(track),
                isTrackStream(track)
              )}\``,
              inline: true,
            }
          )
          .setColor(this.botconfig.EmbedColor);

        const thumb = getTrackThumbnail(track);
        if (thumb) embed.setThumbnail(thumb);

        try {
          const msg = await channel.send({ embeds: [embed] });
          await this.setNowPlayingMessage(player.guildId, msg);
        } catch (err) {
          this.logger.error(`Failed to send now playing embed: ${err.message}`);
        }
      })
      .on("queueEnd", async (player) => {
        const channel = this.channels.cache.get(player.textChannelId);
        if (channel) {
          const embed = new EmbedBuilder()
            .setAuthor({
              name: "The queue has ended",
              iconURL: this.botconfig.IconURL,
            })
            .setColor(this.botconfig.EmbedColor)
            .setTimestamp();

          await channel.send({ embeds: [embed] }).catch(() => {});
        }
        if (!this.botconfig["24/7"]) {
          await player.destroy("queueEnd").catch(() => {});
        }
      })
      .on("playerDestroy", (player) => {
        this.nowPlayingMessages.delete(player.guildId);
      });
  }

  async setNowPlayingMessage(guildId, message) {
    const prev = this.nowPlayingMessages.get(guildId);
    if (prev && typeof prev.delete === "function") {
      await prev.delete().catch(() => {});
    }
    this.nowPlayingMessages.set(guildId, message);
    return message;
  }

  LoadCommands() {
    const commandsDir = path.join(__dirname, "..", "commands");
    if (!fs.existsSync(commandsDir)) return;

    const files = fs.readdirSync(commandsDir).filter((f) => f.endsWith(".js"));
    for (const file of files) {
      try {
        const cmd = require(path.join(commandsDir, file));
        if (!cmd.name || !cmd.description || !cmd.run) {
          this.log(
            `Unable to load Command: ${file}, Reason: File missing run/name/description`
          );
          continue;
        }
        this.commands.set(cmd.name.toLowerCase(), cmd);
        this.log("Command Loaded: " + cmd.name);
      } catch (err) {
        this.logger.error(`Failed to load Command ${file}: ${err.message}`);
      }
    }
  }

  LoadEvents() {
    const eventsDir = path.join(__dirname, "..", "events");
    if (!fs.existsSync(eventsDir)) return;

    const files = fs.readdirSync(eventsDir).filter((f) => f.endsWith(".js"));
    for (const file of files) {
      try {
        const eventName = file.slice(0, -3);
        const event = require(path.join(eventsDir, file));
        if (eventName === "clientReady") {
          this.once(eventName, event.bind(null, this));
        } else {
          this.on(eventName, event.bind(null, this));
        }
        this.log("Event Loaded: " + eventName);
      } catch (err) {
        this.logger.error(`Failed to load Event ${file}: ${err.message}`);
      }
    }
  }

  async GetGuild(guildId) {
    return this.database.guild.get(guildId);
  }

  async EnsureGuild(guildId) {
    let guildDB = await this.GetGuild(guildId);
    if (!guildDB) {
      guildDB = {
        prefix: this.botconfig.DefaultPrefix,
        DJ: null,
      };
      await this.database.guild.set(guildId, guildDB);
    }
    return guildDB;
  }

  log(text) {
    this.logger.log(text);
  }

  /**
   * Sends a payload to either a Channel, Message, or Interaction safely.
   */
  async replyOrSend(target, payload) {
    if (!target) return null;
    try {
      if (typeof target.isRepliable === "function") {
        if (target.deferred || target.replied) {
          return await target.editReply(payload);
        }
        return await target.reply(payload);
      }
      if (typeof target.send === "function") {
        return await target.send(payload);
      }
      if (target.channel && typeof target.channel.send === "function") {
        return await target.channel.send(payload);
      }
    } catch (err) {
      this.logger.error(`Failed to send message: ${err.message}`);
    }
    return null;
  }

  async sendError(target, errorText) {
    const embed = new EmbedBuilder()
      .setTitle("An error occurred")
      .setColor(Colors.Red)
      .setDescription(String(errorText))
      .setFooter({
        text: "If you think this is a bug, please report it in the support server!",
      });

    return this.replyOrSend(target, { embeds: [embed] });
  }

  async sendTime(target, description) {
    const embed = new EmbedBuilder()
      .setColor(this.botconfig.EmbedColor)
      .setDescription(String(description));

    return this.replyOrSend(target, { embeds: [embed] });
  }

  async build() {
    if (this.botconfig.ExpressServer) {
      const port = process.env.PORT || this.botconfig.Port;
      this.http.listen(port, () =>
        this.log(`Web Server started on http://localhost:${port}`)
      );
    }
    await this.login(this.botconfig.Token);
  }

  async RegisterSlashCommands() {
    const register = require("../util/RegisterSlashCommands");
    if (this.botconfig.GlobalSlashCommands) {
      await register(this, null);
      return;
    }
    for (const guildId of this.guilds.cache.keys()) {
      await register(this, guildId);
    }
  }
}

module.exports = DiscordMusicBot;
