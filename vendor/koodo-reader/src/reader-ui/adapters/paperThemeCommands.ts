import { saveSettings } from './settingsCommands';
export const READER_PAPER_THEMES = [
 {key:'light',backgroundColor:'#ffffff',textColor:'#252a32'},
 {key:'night',backgroundColor:'#1e1e20',textColor:'#c6c7cb'},
];
export function applyPaperTheme(store: Parameters<typeof saveSettings>[0], colors: {
  backgroundColor?: string;
  textColor?: string;
}, mode: 'manual' | 'follow') {
  saveSettings(store, {
    readerCenterContentThemeMode: mode,
    ...colors,
    isOverwriteText: 'yes'
  });
}
export function syncFollowPaperTheme(store: Parameters<typeof saveSettings>[0], {
  mode,
  appearance,
  presets
}: {
  mode: 'manual' | 'follow';
  appearance: 'light' | 'dark';
  presets: {
    key: string;
    backgroundColor: string;
    textColor: string;
  }[];
}) {

  const preset = presets.find(item => item.key === (appearance === 'dark' ? 'night' : 'light'));
  if (!preset) return null;
  if (store.getReaderConfig('readerCenterContentThemeMode') === 'follow' && store.getReaderConfig('backgroundColor') === preset.backgroundColor && store.getReaderConfig('textColor') === preset.textColor && store.getReaderConfig('isOverwriteText') === 'yes') return null;
  const colors = {
    backgroundColor: preset.backgroundColor,
    textColor: preset.textColor
  };
  applyPaperTheme(store, colors, 'follow');
  return colors;
}
