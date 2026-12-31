const fs = require("fs");
const path = require("path");

/**
 * Lightweight JSON key-value store replacing legacy `jsoning`.
 * Reads/writes directly to guild.json in the project root with atomic saves.
 */
class GuildStore {
  constructor(filename = "guild.json") {
    this.filePath = path.isAbsolute(filename)
      ? filename
      : path.join(__dirname, "..", filename);
    this.data = this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) {
        fs.writeFileSync(this.filePath, "{}", "utf8");
        return {};
      }
      const raw = fs.readFileSync(this.filePath, "utf8").trim();
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  _save() {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), "utf8");
    fs.renameSync(tmpPath, this.filePath);
  }

  async get(key) {
    return Object.prototype.hasOwnProperty.call(this.data, key)
      ? this.data[key]
      : undefined;
  }

  async set(key, value) {
    this.data[key] = value;
    this._save();
    return true;
  }

  async has(key) {
    return Object.prototype.hasOwnProperty.call(this.data, key);
  }

  async delete(key) {
    if (!Object.prototype.hasOwnProperty.call(this.data, key)) return false;
    delete this.data[key];
    this._save();
    return true;
  }

  async all() {
    return { ...this.data };
  }
}

module.exports = GuildStore;
