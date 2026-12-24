import {readPreferences,updatePreferences,handlePreferenceRequest} from './readerPreferences';
import {ConfigService} from '../../assets/lib/kookit-extra-browser.min';
declare const jest:any,it:any,expect:any,beforeEach:any;
jest.mock('../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{getReaderConfig:require('@jest/globals').jest.fn(),setReaderConfig:require('@jest/globals').jest.fn()}}));
jest.mock('../../pages/manager/readerAppearance',()=>({getReaderAppearance:()=> 'dark',setReaderAppearance:require('@jest/globals').jest.fn()}));
jest.mock('../../reader-ui/motion/coverMotionPreference',()=>({setCoverMotionPreference:require('@jest/globals').jest.fn()}));
const original:Record<string,string>={isOpenBook:'yes',isDeleteShelfBook:'no',startupShelf:'旧书架',lang:'ja'};
beforeEach(()=>{jest.clearAllMocks();(ConfigService.getReaderConfig as any).mockImplementation((key:string)=>original[key]||'');});
it('reads legacy values without changing defaults, keys or unrelated settings',()=>{
 const values=readPreferences();expect(values).toMatchObject(original);expect(values.appearance).toBe('dark');expect(ConfigService.setReaderConfig).not.toHaveBeenCalled();expect(values.apiKey).toBeUndefined();
});
it('writes only the explicitly edited key',()=>{updatePreferences({isOpenBook:'no'});expect(ConfigService.setReaderConfig).toHaveBeenCalledTimes(1);expect(ConfigService.setReaderConfig).toHaveBeenCalledWith('isOpenBook','no');});
it('rejects unknown keys atomically before modifying any setting',()=>{
 expect(()=>updatePreferences({isOpenBook:'no',apiKey:'secret'})).toThrow();expect(ConfigService.setReaderConfig).not.toHaveBeenCalled();
});
it('ignores preferences commands from another window',()=>{
 expect(handlePreferenceRequest({source:{},data:{type:'reader-center:preferences',requestId:'x',patch:{isOpenBook:'no'}}} as any,window.parent)).toBe(false);expect(ConfigService.setReaderConfig).not.toHaveBeenCalled();
});
