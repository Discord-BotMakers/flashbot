const { EventEmitter } = require("events");
const { spawn } = require("child_process");
const fs = require("fs");
const {
  AudioPlayerStatus,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
} = require("@discordjs/voice");
const ffmpegPath = require("ffmpeg-static");
const ytdlp = require("youtube-dl-exec");

const URL_REGEX = /^https?:\/\/\S+$/i;

function isPlaylistUrl(url) {
  return (
    URL_REGEX.test(url) &&
    (/[?&]list=/.test(url) || /\/playlist\b/.test(url))
  );
}

function getCookieArgs() {
  const cookiesPath = process.env.YTDLP_COOKIES_PATH;
  if (cookiesPath && fs.existsSync(cookiesPath)) {
    return { cookies: cookiesPath };
  }
  return {};
}

function mapEntryToTrack(entry, requester) {
  const id = entry.id || "";
  const url =
    entry.webpage_url ||
    (entry.url && URL_REGEX.test(entry.url)
      ? entry.url
      : id
      ? `https://www.youtube.com/watch?v=${id}`
      : "");

  const durationSec =
    typeof entry.duration === "number" && Number.isFinite(entry.duration)
      ? entry.duration
      : 0;
  const durationMs = Math.round(durationSec * 1000);
  const isLive = Boolean(entry.is_live || entry.live_status === "is_live");
  const thumbnail =
    entry.thumbnail ||
    (Array.isArray(entry.thumbnails) && entry.thumbnails.length > 0
      ? entry.thumbnails[entry.thumbnails.length - 1].url
      : null) ||
    (id && /^[a-zA-Z0-9_-]{11}$/.test(id)
      ? `https://img.youtube.com/vi/${id}/mqdefault.jpg`
      : null);

  return {
    encoded: url,
    requester: requester || null,
    info: {
      identifier: id,
      title: entry.title || "Unknown Title",
      author: entry.uploader || entry.channel || entry.artist || "Unknown Author",
      uri: url,
      length: durationMs,
      duration: durationMs,
      isStream: isLive,
      isSeekable: !isLive && durationMs > 0,
      artworkUrl: thumbnail,
      sourceName: (entry.extractor_key || entry.extractor || "youtube").toLowerCase(),
    },
  };
}

class GuildQueue {
  constructor() {
    this.current = null;
    this.tracks = [];
    this.utils = {
      totalDuration: () => {
        const currentDur = this.current ? this.current.info.duration || 0 : 0;
        return this.tracks.reduce(
          (sum, t) => sum + (t?.info?.duration || 0),
          currentDur
        );
      },
      save: async () => {},
    };
  }

  async add(item) {
    if (Array.isArray(item)) {
      this.tracks.push(...item);
    } else if (item) {
      this.tracks.push(item);
    }
    return this.tracks;
  }

  async remove(index) {
    if (index < 0 || index >= this.tracks.length) return null;
    const [removed] = this.tracks.splice(index, 1);
    return removed || null;
  }

  async splice(start, deleteCount, ...items) {
    return this.tracks.splice(start, deleteCount, ...items);
  }

  async shuffle() {
    for (let i = this.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
    }
    return this.tracks;
  }

  async clear() {
    this.tracks = [];
  }
}

class GuildPlayer {
  constructor(manager, options) {
    this.manager = manager;
    this.guildId = options.guildId;
    this.voiceChannelId = options.voiceChannelId;
    this.textChannelId = options.textChannelId;
    this.selfDeaf = options.selfDeaf !== false;
    this.volume = typeof options.volume === "number" ? options.volume : 88;
    this.repeatMode = "off"; // "off" | "track" | "queue"
    this.connected = false;
    this.playing = false;
    this.paused = false;
    this.destroyed = false;

    this.queue = new GuildQueue();
    this.connection = null;
    this.audioPlayer = createAudioPlayer({
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Pause,
      },
    });
    this.resource = null;
    this._ffmpegProc = null;
    this._ytdlpProc = null;
    this._seekOffsetMs = 0;
    this._suppressIdle = false;
    this._eqBands = [];
    this._emptyQueueTimer = null;

    this.filterManager = {
      setEQ: async (bands) => {
        this._eqBands = Array.isArray(bands) ? bands : [];
        if (this.queue.current && (this.playing || this.paused)) {
          await this._startTrack(this.queue.current, this.position, true);
        }
      },
      clearEQ: async () => {
        this._eqBands = [];
        if (this.queue.current && (this.playing || this.paused)) {
          await this._startTrack(this.queue.current, this.position, true);
        }
      },
    };

    this._bindAudioEvents();
  }

  get position() {
    if (!this.resource) return 0;
    return this._seekOffsetMs + (this.resource.playbackDuration || 0);
  }

  _bindAudioEvents() {
    this.audioPlayer.on(AudioPlayerStatus.Playing, () => {
      this.playing = true;
      this.paused = false;
    });

    this.audioPlayer.on(AudioPlayerStatus.Paused, () => {
      this.paused = true;
      this.playing = false;
    });

    this.audioPlayer.on(AudioPlayerStatus.AutoPaused, () => {
      this.paused = true;
      this.playing = false;
    });

    this.audioPlayer.on(AudioPlayerStatus.Idle, async () => {
      this._killProcesses();
      if (this._suppressIdle || this.destroyed) {
        this._suppressIdle = false;
        return;
      }

      this.playing = false;
      this.paused = false;
      const finished = this.queue.current;

      if (finished && this.repeatMode === "track") {
        await this._startTrack(finished, 0, true);
        return;
      }

      if (finished && this.repeatMode === "queue") {
        this.queue.tracks.push(finished);
      }

      if (this.queue.tracks.length > 0) {
        const next = this.queue.tracks.shift();
        await this._startTrack(next, 0, false);
        return;
      }

      this.queue.current = null;
      this.resource = null;
      this._seekOffsetMs = 0;
      this.manager.emit("queueEnd", this);

      const destroyMs = this.manager.options?.playerOptions?.onEmptyQueue?.destroyAfterMs;
      if (typeof destroyMs === "number" && destroyMs > 0) {
        this._clearEmptyTimer();
        this._emptyQueueTimer = setTimeout(() => {
          if (!this.queue.current && this.queue.tracks.length === 0 && !this.destroyed) {
            this.destroy("emptyQueueTimeout").catch(() => {});
          }
        }, destroyMs);
      }
    });

    this.audioPlayer.on("error", (err) => {
      this.manager.client.logger.error(
        `AudioPlayer error (guild ${this.guildId}): ${err.message}`
      );
      this._killProcesses();
      if (!this.destroyed && !this._suppressIdle) {
        this.audioPlayer.stop(true);
      }
    });
  }

  _clearEmptyTimer() {
    if (this._emptyQueueTimer) {
      clearTimeout(this._emptyQueueTimer);
      this._emptyQueueTimer = null;
    }
  }

  _killProcesses() {
    if (this._ffmpegProc) {
      try {
        this._ffmpegProc.kill("SIGKILL");
      } catch {}
      this._ffmpegProc = null;
    }
    if (this._ytdlpProc) {
      try {
        this._ytdlpProc.kill("SIGKILL");
      } catch {}
      this._ytdlpProc = null;
    }
  }

  _buildAudioFilterArgs() {
    if (!this._eqBands || this._eqBands.length === 0) return [];
    const maxGain = Math.max(...this._eqBands.map((b) => Number(b?.gain) || 0));
    if (maxGain <= 0) return [];
    // Convert Lavalink-style 0.0–0.35 gain to FFmpeg bass equalizer dB (approx 0–14 dB)
    const db = Math.min(18, Math.round(maxGain * 35));
    return [
      "-af",
      `equalizer=f=60:t=h:w=100:g=${db},equalizer=f=170:t=h:w=120:g=${Math.round(db * 0.7)}`,
    ];
  }

  async connect() {
    const guild = this.manager.client.guilds.cache.get(this.guildId);
    if (!guild) throw new Error("Guild not found.");

    if (
      this.connection &&
      this.connection.state.status !== VoiceConnectionStatus.Destroyed &&
      this.connection.joinConfig.channelId === this.voiceChannelId
    ) {
      this.connected = true;
      return;
    }

    if (
      this.connection &&
      this.connection.state.status !== VoiceConnectionStatus.Destroyed
    ) {
      this.connection.destroy();
    }

    this.connection = joinVoiceChannel({
      channelId: this.voiceChannelId,
      guildId: this.guildId,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: this.selfDeaf,
      selfMute: false,
    });

    this.connection.subscribe(this.audioPlayer);

    this.connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(this.connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(this.connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        if (!this.destroyed) {
          this.destroy("disconnected").catch(() => {});
        }
      }
    });

    try {
      await entersState(this.connection, VoiceConnectionStatus.Ready, 15_000);
      this.connected = true;
    } catch (err) {
      this.connected = false;
      throw new Error(`Failed to join voice channel: ${err.message}`);
    }
  }

  async search({ query }, requester) {
    if (!query || !String(query).trim()) {
      return { loadType: "empty", tracks: [], playlist: null };
    }

    const q = String(query).trim();
    const isUrl = URL_REGEX.test(q);
    const cookieArgs = getCookieArgs();

    try {
      if (isUrl && isPlaylistUrl(q)) {
        const info = await ytdlp(q, {
          dumpSingleJson: true,
          flatPlaylist: true,
          noWarnings: true,
          skipDownload: true,
          ...cookieArgs,
        });

        const entries = Array.isArray(info?.entries) ? info.entries : [];
        const tracks = entries
          .filter((e) => e && (e.id || e.url || e.webpage_url))
          .map((e) => mapEntryToTrack(e, requester));

        if (tracks.length === 0) {
          return { loadType: "empty", tracks: [], playlist: null };
        }

        const totalDuration = tracks.reduce(
          (sum, t) => sum + (t.info.duration || 0),
          0
        );

        return {
          loadType: "playlist",
          tracks,
          playlist: {
            name: info.title || "YouTube Playlist",
            uri: info.webpage_url || q,
            duration: totalDuration,
            thumbnail: tracks[0]?.info?.artworkUrl || null,
          },
        };
      }

      if (isUrl) {
        const info = await ytdlp(q, {
          dumpSingleJson: true,
          noPlaylist: true,
          noWarnings: true,
          skipDownload: true,
          ...cookieArgs,
        });

        if (!info) return { loadType: "empty", tracks: [], playlist: null };
        return {
          loadType: "track",
          tracks: [mapEntryToTrack(info, requester)],
          playlist: null,
        };
      }

      // Text search on YouTube
      const info = await ytdlp(`ytsearch10:${q}`, {
        dumpSingleJson: true,
        flatPlaylist: true,
        noWarnings: true,
        skipDownload: true,
        ...cookieArgs,
      });

      const entries = Array.isArray(info?.entries) ? info.entries : [];
      const tracks = entries
        .filter((e) => e && (e.id || e.url || e.webpage_url))
        .map((e) => mapEntryToTrack(e, requester));

      if (tracks.length === 0) {
        return { loadType: "empty", tracks: [], playlist: null };
      }

      return {
        loadType: "search",
        tracks,
        playlist: null,
      };
    } catch (err) {
      return {
        loadType: "error",
        tracks: [],
        playlist: null,
        exception: { message: err?.stderr || err?.message || "Failed to load track." },
      };
    }
  }

  async _resolveStreamUrl(trackUrl) {
    const output = await ytdlp(trackUrl, {
      getUrl: true,
      format: "bestaudio[acodec=opus]/bestaudio/best",
      noPlaylist: true,
      noWarnings: true,
      ...getCookieArgs(),
    });
    const url = String(output || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => URL_REGEX.test(l));
    return url || null;
  }

  async _startTrack(track, seekMs = 0, isRestart = false) {
    if (!track || this.destroyed) return;
    this._clearEmptyTimer();

    const wasPaused = isRestart && this.paused;
    this._suppressIdle = true;
    this._killProcesses();
    this.audioPlayer.stop(true);
    this._suppressIdle = false;

    this.queue.current = track;
    this._seekOffsetMs = Math.max(0, Math.floor(seekMs));

    const bin = ffmpegPath || "ffmpeg";
    const seekSec = Math.floor(this._seekOffsetMs / 1000);
    const filterArgs = this._buildAudioFilterArgs();

    let inputArgs;
    let inputStream = null;

    try {
      const streamUrl = await this._resolveStreamUrl(track.info.uri);
      if (streamUrl) {
        inputArgs = [
          "-reconnect", "1",
          "-reconnect_streamed", "1",
          "-reconnect_delay_max", "5",
          ...(seekSec > 0 ? ["-ss", String(seekSec)] : []),
          "-i", streamUrl,
        ];
      }
    } catch {
      inputArgs = null;
    }

    if (!inputArgs) {
      // Fallback: pipe yt-dlp stdout directly into ffmpeg
      this._ytdlpProc = ytdlp.exec(
        track.info.uri,
        {
          output: "-",
          format: "bestaudio/best",
          noPlaylist: true,
          quiet: true,
          ...getCookieArgs(),
        },
        { stdio: ["ignore", "pipe", "ignore"] }
      );
      inputStream = this._ytdlpProc.stdout;
      inputArgs = [
        ...(seekSec > 0 ? ["-ss", String(seekSec)] : []),
        "-i", "pipe:0",
      ];
    }

    const ffmpegArgs = [
      "-loglevel", "0",
      ...inputArgs,
      "-vn",
      ...filterArgs,
      "-f", "s16le",
      "-ar", "48000",
      "-ac", "2",
      "pipe:1",
    ];

    this._ffmpegProc = spawn(bin, ffmpegArgs, {
      stdio: ["pipe", "pipe", "ignore"],
    });

    if (inputStream) {
      inputStream.pipe(this._ffmpegProc.stdin).on("error", () => {});
    } else {
      this._ffmpegProc.stdin.end();
    }

    this._ffmpegProc.on("error", (err) => {
      this.manager.client.logger.error(
        `FFmpeg error (guild ${this.guildId}): ${err.message}`
      );
    });

    this.resource = createAudioResource(this._ffmpegProc.stdout, {
      inputType: StreamType.Raw,
      inlineVolume: true,
    });
    this.resource.volume?.setVolume(Math.max(0, this.volume) / 100);

    this.audioPlayer.play(this.resource);
    if (wasPaused) {
      this.audioPlayer.pause(true);
    }

    if (!isRestart) {
      this.manager.emit("trackStart", this, track);
    }
  }

  async play() {
    if (!this.queue.current && this.queue.tracks.length > 0) {
      const next = this.queue.tracks.shift();
      await this._startTrack(next, 0, false);
    }
  }

  async pause(shouldPause = true) {
    if (shouldPause === false) return this.resume();
    this.audioPlayer.pause(true);
    this.paused = true;
    this.playing = false;
  }

  async resume() {
    this.audioPlayer.unpause();
    this.paused = false;
    this.playing = true;
  }

  async skip() {
    this._suppressIdle = false;
    this._killProcesses();
    this.audioPlayer.stop(true);
  }

  async seek(ms) {
    if (!this.queue.current) return;
    await this._startTrack(this.queue.current, ms, true);
  }

  async setVolume(volume) {
    this.volume = Math.max(0, Math.min(100, Number(volume) || 0));
    if (this.resource?.volume) {
      this.resource.volume.setVolume(this.volume / 100);
    }
    return this.volume;
  }

  async setRepeatMode(mode) {
    if (mode === "off" || mode === "track" || mode === "queue") {
      this.repeatMode = mode;
    }
    return this.repeatMode;
  }

  async destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this._clearEmptyTimer();
    this._suppressIdle = true;
    this._killProcesses();
    this.audioPlayer.stop(true);
    this.playing = false;
    this.paused = false;
    this.connected = false;
    this.queue.current = null;
    this.queue.tracks = [];

    if (
      this.connection &&
      this.connection.state.status !== VoiceConnectionStatus.Destroyed
    ) {
      try {
        this.connection.destroy();
      } catch {}
    }

    this.manager.players.delete(this.guildId);
    this.manager.emit("playerDestroy", this);
  }
}

class MusicManager extends EventEmitter {
  constructor(client, options = {}) {
    super();
    this.client = client;
    this.options = options;
    this.players = new Map();
    // Compatibility shim so existing checks succeed cleanly without Lavalink
    this.nodeManager = {
      nodes: new Map([["local", { id: "local", connected: true }]]),
    };
  }

  async init() {
    this.client.log("Audio engine ready (direct YouTube via yt-dlp + FFmpeg)");
  }

  sendRawData() {
    // No-op: @discordjs/voice receives voice packets directly via guild.voiceAdapterCreator
  }

  getPlayer(guildId) {
    return this.players.get(guildId) || null;
  }

  createPlayer(options) {
    const existing = this.players.get(options.guildId);
    if (existing && !existing.destroyed) {
      if (options.voiceChannelId) existing.voiceChannelId = options.voiceChannelId;
      if (options.textChannelId) existing.textChannelId = options.textChannelId;
      return existing;
    }
    const player = new GuildPlayer(this, options);
    this.players.set(options.guildId, player);
    return player;
  }
}

module.exports = MusicManager;
