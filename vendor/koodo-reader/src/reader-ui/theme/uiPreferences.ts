const rgb = (hex: string) => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
const hex = (values: number[]) => '#' + values.map(value => Math.round(value).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, ratio: number) => hex(rgb(a).map((value, index) => value * (1 - ratio) + rgb(b)[index] * ratio));
const luminance = (color: string) => rgb(color).map(value => {
  const x = value / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
export function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function customAccent(value: string): Record<string, string> | null {
  if (/^#[\da-f]{3}$/i.test(value)) value='#'+value.slice(1).split('').map(char=>char+char).join('');
  const legacyRgb=value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)$/i);
  if(legacyRgb)value=hex(legacyRgb.slice(1,4).map(part=>Math.min(255,Math.max(0,Number(part)))));
  if (!/^#[\da-f]{6}$/i.test(value)) return null;
  const result: Record<string, string> = {};
  for (const mode of ['light', 'dark']) {
    const background = mode === 'light' ? '#faf9f6' : '#191c1b',
      on = contrast(value, '#ffffff') >= contrast(value, '#000000') ? '#ffffff' : '#000000';
    result[mode + '-solid'] = value;
    result[mode + '-hover'] = mix(value, on === '#ffffff' ? '#000000' : '#ffffff', 0.1);
    result[mode + '-pressed'] = mix(value, on === '#ffffff' ? '#000000' : '#ffffff', 0.2);
    result[mode + '-on'] = on;
    result[mode + '-soft'] = mix(background, value, 0.12);
    result[mode + '-soft-hover'] = mix(background, value, 0.18);
    result[mode + '-soft-pressed'] = mix(background, value, 0.24);
    const surfaces = [background, ...['soft', 'soft-hover', 'soft-pressed'].map(state => result[mode + '-' + state])];
    let text = value;
    for (let i = 0; i < 40 && surfaces.some(surface => contrast(text, surface) < 5); i++) text = mix(text, mode === 'light' ? '#000000' : '#ffffff', 0.1);
    result[mode + '-text'] = text;
  }
  return result;
}
export function applyUiAccent(target: HTMLElement, value: string) {
  const palette = customAccent(value);
  for (const mode of ['light', 'dark']) for (const key of ['solid', 'hover', 'pressed', 'on', 'text', 'soft', 'soft-hover', 'soft-pressed']) {
    const name = `--reader-ui-${mode}-${key}`;
    if (palette) target.style.setProperty(name, palette[mode + '-' + key]);else target.style.removeProperty(name);
  }
}
