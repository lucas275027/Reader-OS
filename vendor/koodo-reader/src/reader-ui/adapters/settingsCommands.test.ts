import { saveSettings } from './settingsCommands';
declare const it: any, expect: any;
it('rolls back coupled deletion settings when the second write fails', () => {
  const values: any = {
    isDisableTrashBin: 'no',
    isDeleteShelfBook: 'yes'
  };
  let fail = true;
  const config = {
    getReaderConfig: key => values[key],
    setReaderConfig: (key, value) => {
      if (key === 'isDeleteShelfBook' && fail) {
        fail = false;
        throw Error('quota exceeded');
      }
      values[key] = value;
    }
  };
  expect(() => saveSettings(config, {
    isDisableTrashBin: 'yes',
    isDeleteShelfBook: 'yes'
  })).toThrow('quota exceeded');
  expect(values).toEqual({
    isDisableTrashBin: 'no',
    isDeleteShelfBook: 'yes'
  });
});
it('retains existing configuration keys and values including manual paper choice', () => {
  const values: any = {
    readerCenterContentThemeMode: 'manual',
    readerCenterContentTheme: 'sepia'
  };
  saveSettings({
    getReaderConfig: key => values[key] || '',
    setReaderConfig: (key, value) => {
      values[key] = value;
    }
  }, {
    isPrecacheBook: 'yes'
  });
  expect(values).toEqual({
    readerCenterContentThemeMode: 'manual',
    readerCenterContentTheme: 'sepia',
    isPrecacheBook: 'yes'
  });
});
