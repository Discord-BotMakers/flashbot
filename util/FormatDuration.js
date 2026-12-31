/**
 * Formats a duration in milliseconds to colon notation (e.g., "3:45" or "1:02:05").
 * Returns "LIVE" for streams or non-positive/invalid durations when flagged.
 * @param {number} ms
 * @param {boolean} [isStream=false]
 * @returns {string}
 */
function formatDuration(ms, isStream = false) {
  if (isStream) return "LIVE";
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "0:00";

  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
}

/**
 * Formats an uptime in milliseconds to "Xd, Yh, Zm".
 * @param {number} ms
 * @returns {string}
 */
function formatUptime(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "0d, 0h, 0m";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return `${days}d, ${hours}h, ${minutes}m`;
}

module.exports = { formatDuration, formatUptime };
