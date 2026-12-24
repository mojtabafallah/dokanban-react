export const validColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function palette(value: string) {
  const color = validColor(value) ? value : "#076c60";
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const background = luminance(rgb);
  const blackContrast = (background + 0.05) / 0.05;
  const whiteContrast = 1.05 / (background + 0.05);

  // Keep accent text readable even on the darkest 10% tint used for --soft.
  const lightSurface = luminance([229, 229, 229]);
  let ink = rgb;
  while ((lightSurface + 0.05) / (luminance(ink) + 0.05) < 4.5) {
    ink = ink.map(c => Math.floor(c * 0.9));
  }
  return {
    "--primary": color,
    "--on-primary": blackContrast >= whiteContrast ? "#000000" : "#ffffff",
    "--accent": "rgb(" + ink.join(",") + ")",
  };
}
