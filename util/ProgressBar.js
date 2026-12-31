/**
 * Create a clamped text progress bar.
 * @param {number} value - Current position
 * @param {number} maxValue - Total duration
 * @param {number} size - Bar width in characters
 * @returns {{ Bar: string, percentageText: string }}
 */
module.exports = (value, maxValue, size = 15) => {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return {
      Bar: "▇".repeat(size),
      percentageText: "LIVE",
    };
  }

  const ratio = Math.min(1, Math.max(0, (value || 0) / maxValue));
  const progress = Math.round(size * ratio);
  const emptyProgress = Math.max(0, size - progress);

  const progressText = "▇".repeat(progress);
  const emptyProgressText = "—".repeat(emptyProgress);
  const percentageText = Math.round(ratio * 100) + "%";

  return { Bar: progressText + emptyProgressText, percentageText };
};
