export function formatCurrency(amount: number, currency = "GBP"): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency.toUpperCase(),
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${amount.toFixed(2)}`;
  }
}

export function normalizeColour(value?: string, fallback = "#d8e9df"): string {
  const raw = value?.trim() ?? "";
  const flutterColour = raw.match(/^0x([\da-f]{8})$/i);
  if (flutterColour) return `#${flutterColour[1].slice(2)}`;
  if (/^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(raw)) return raw;
  if (/^[\da-f]{6}$/i.test(raw)) return `#${raw}`;
  return fallback;
}

function channelLuminance(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function rgbLuminance(rgb: [number, number, number]): number {
  return 0.2126 * channelLuminance(rgb[0]) + 0.7152 * channelLuminance(rgb[1]) + 0.0722 * channelLuminance(rgb[2]);
}

export function categoryIconBackground(value?: string): string {
  const normalized = normalizeColour(value, "#e6f1e9").slice(1);
  const hex = normalized.length === 3 ? normalized.split("").map((digit) => digit + digit).join("") : normalized;
  const source: [number, number, number] = [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
  const foreground: [number, number, number] = [70, 86, 75]; // #46564b
  const foregroundLuminance = rgbLuminance(foreground);
  let whiteness = 0.78;
  let background: [number, number, number];
  do {
    background = source.map((channel) => Math.round(channel + (255 - channel) * whiteness)) as [number, number, number];
    const backgroundLuminance = rgbLuminance(background);
    const contrast = (backgroundLuminance + 0.05) / (foregroundLuminance + 0.05);
    if (contrast >= 4.5 || whiteness >= 1) break;
    whiteness = Math.min(1, whiteness + 0.04);
  } while (true);
  return `#${background.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function formatDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}
