// Contrast helper shared by Choice buttons and calendar status pills.
// Returns black or white text for a filled background (WCAG relative luminance).
export function readableOn(hex: string): string | null {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return null;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}
