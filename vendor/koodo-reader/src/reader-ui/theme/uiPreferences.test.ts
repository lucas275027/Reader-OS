import { customAccent, contrast } from './uiPreferences';
declare const it: any, expect: any;
it('uses readable foregrounds for every custom button state in both modes', () => {
  for (const color of ['#ffffff', '#000000', '#777777', '#f97316', '#0179ca', '#9bb9a6']) {
    const p = customAccent(color)!;
    for (const mode of ['light', 'dark']) {
      for (const state of ['solid', 'hover', 'pressed']) expect(contrast(p[mode + '-' + state], p[mode + '-on'])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p[mode + '-text'], mode === 'light' ? '#faf9f6' : '#191c1b')).toBeGreaterThanOrEqual(4.5);
      for (const state of ['soft', 'soft-hover', 'soft-pressed']) expect(contrast(p[mode + '-text'], p[mode + '-' + state])).toBeGreaterThanOrEqual(4.5);
    }
  }
});
it('keeps the selected sage default and rejects invalid stored color values', () => {
  expect(customAccent('default')).toBeNull();
  expect(customAccent('url(example)')).toBeNull();
});

it('retains legacy RGB and shorthand stored color preferences',()=>{expect(customAccent('rgba(1,121,202,1)')).toEqual(customAccent('#0179ca'));expect(customAccent('#abc')).toEqual(customAccent('#aabbcc'));});
