/**
 * Converts a byte count into a human-readable string (e.g. 1024 -> "1 KB").
 *
 * Scales up to gigabytes and rounds non-integer values to one decimal place.
 *
 * @param n - The number of bytes.
 * @returns A human-readable size string with the appropriate unit.
 */
export function formatBytes(n: number): string {
  const units = ["B", "KB", "MB", "GB"];

  let value = n;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }

  const rounded = Number.isInteger(value) ? value : Math.round(value * 10) / 10;
  return `${rounded} ${units[unitIndex]}`;
}
