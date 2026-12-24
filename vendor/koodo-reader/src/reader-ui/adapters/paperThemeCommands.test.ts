import { applyPaperTheme, syncFollowPaperTheme } from './paperThemeCommands';
declare const it: any, expect: any, jest: any;
it('writes only paper keys and manual mode, preserves app appearance, rolls back partial failure', () => {
  const values: any = {
    appSkin: 'night',
    readerCenterContentThemeMode: 'follow',
    backgroundColor: '#fff',
    textColor: '#000',
    isOverwriteText: 'no'
  };
  const store = {
    getReaderConfig: (key: string) => values[key] || '',
    setReaderConfig: jest.fn((key: string, value: string) => {
      if (key === 'textColor' && value === '#bad') throw new Error('disk');
      values[key] = value;
    })
  };
  expect(() => applyPaperTheme(store, {
    backgroundColor: '#123',
    textColor: '#bad'
  }, 'manual')).toThrow('disk');
  expect(values).toEqual({
    appSkin: 'night',
    readerCenterContentThemeMode: 'follow',
    backgroundColor: '#fff',
    textColor: '#000',
    isOverwriteText: 'no'
  });
  applyPaperTheme(store, {
    backgroundColor: '#def',
    textColor: '#123'
  }, 'manual');
  expect(values.appSkin).toBe('night');
  expect(values.readerCenterContentThemeMode).toBe('manual');
});
it('follows only explicit application mode and avoids redundant writes', () => {
  const values: any = {
      backgroundColor: '#fff',
      textColor: '#111'
    },
    write = jest.fn((key: string, value: string) => {
      values[key] = value;
    }),
    store = {
      getReaderConfig: (key: string) => values[key] || '',
      setReaderConfig: write
    };
  const presets = [{
    key: 'light',
    backgroundColor: '#fff',
    textColor: '#111'
  }, {
    key: 'night',
    backgroundColor: '#222',
    textColor: '#eee'
  }];
  expect(syncFollowPaperTheme(store, {
    mode: 'follow',
    appearance: 'dark',
    presets
  })).toEqual({
    backgroundColor: '#222',
    textColor: '#eee'
  });
  const count = write.mock.calls.length;
  expect(syncFollowPaperTheme(store, {
    mode: 'follow',
    appearance: 'dark',
    presets
  })).toBeNull();
  expect(write).toHaveBeenCalledTimes(count);
});
it('migrates manual colors to independent application appearance, including matching-color legacy config',()=>{
 const values:any={readerCenterContentThemeMode:'manual',backgroundColor:'#222',textColor:'#eee',appSkin:'host'};
 const store={getReaderConfig:(key:string)=>values[key]||'',setReaderConfig:(key:string,value:string)=>{values[key]=value;}};
 syncFollowPaperTheme(store,{mode:'manual',appearance:'dark',presets:[{key:'night',backgroundColor:'#222',textColor:'#eee'}]});
 expect(values.readerCenterContentThemeMode).toBe('follow');
 expect(values.appSkin).toBe('host');
});
it('makes authored heading colors follow the paper palette through the existing engine override flag',()=>{
 const values:any={readerCenterContentThemeMode:'follow',backgroundColor:'#222',textColor:'#eee',isOverwriteText:'no'};
 const store={getReaderConfig:(key:string)=>values[key]||'',setReaderConfig:(key:string,value:string)=>{values[key]=value;}};
 expect(syncFollowPaperTheme(store,{mode:'follow',appearance:'dark',presets:[{key:'night',backgroundColor:'#222',textColor:'#eee'}]})).not.toBeNull();expect(values.isOverwriteText).toBe('yes');
});
