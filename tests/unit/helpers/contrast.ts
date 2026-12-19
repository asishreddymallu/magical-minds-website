/** WCAG 2.x contrast helpers, used to check the brand palette in tests. */

const HEX_PATTERN = /^#([0-9a-f]{6})$/i;

function channelToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const match = HEX_PATTERN.exec(hex);
  if (!match) throw new Error(`Expected a 6-digit hex colour, got "${hex}"`);
  const value = Number.parseInt(match[1], 16);
  const [r, g, b] = [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff].map(channelToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * `top` painted at `alpha` (0 to 1) over `bottom`, mixed per channel in gamma-encoded sRGB, which
 * is what CSS `color-mix(in srgb, …)` and ordinary alpha compositing do.
 */
export function mixHex(top: string, bottom: string, alpha: number): string {
  const channels = (hex: string): number[] => {
    const match = HEX_PATTERN.exec(hex);
    if (!match) throw new Error(`Expected a 6-digit hex colour, got "${hex}"`);
    const value = Number.parseInt(match[1], 16);
    return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
  };
  const [topChannels, bottomChannels] = [channels(top), channels(bottom)];
  const mixed = topChannels.map((channel, index) => Math.round(channel * alpha + bottomChannels[index] * (1 - alpha)));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}
