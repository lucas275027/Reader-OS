import React from "react";
import { saveSettings } from "../../../reader-ui/adapters/settingsCommands";
import { isElectron } from "react-device-detect";
import { Select } from "../../../reader-ui/primitives/Controls";
import { SettingsToggle as ToggleRow, SettingsSection as Section } from "../../../reader-ui/settings/SettingsFields";
import css from "../../../reader-ui/settings/SettingsWorkspace.module.css";
import i18n from "../../../i18n";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import { langList, searchList } from "../../../constants/settingList";
import MoreSetting from "../moreSetting";
import ChapterSetting from "../chapterSetting";
import TextSetting from "../textSetting";
import DictSetting from "../dictSetting";
export const ReaderOsLanguageControl: React.FC = () => {
  const [language, setLanguage] = React.useState(ConfigService.getReaderConfig("lang") || "zhCN");
  const changeLanguage = (value: string) => {
    setLanguage(value);
    i18n.changeLanguage(value);
    ConfigService.setReaderConfig("lang", value);
  };
  return <Section title="语言"><Select label="界面语言" value={language} onChange={changeLanguage} options={langList} /></Section>;
};
export const ReaderOsLibraryDataSetting: React.FC = () => {
  const [directDelete, setDirectDelete] = React.useState(ConfigService.getReaderConfig("isDisableTrashBin") === "yes" && ConfigService.getReaderConfig("isDeleteShelfBook") === "yes");
  const [precache, setPrecache] = React.useState(ConfigService.getReaderConfig("isPrecacheBook") === "yes");
  const [exportOriginalName, setExportOriginalName] = React.useState(ConfigService.getReaderConfig("isExportOriginalName") === "yes");
  const [startupShelf, setStartupShelf] = React.useState(ConfigService.getReaderConfig("startupShelf") || "");
  const setDirectDeletion = (direct: boolean) => {
    saveSettings(ConfigService, {
      isDisableTrashBin: direct ? 'yes' : 'no',
      isDeleteShelfBook: direct ? 'yes' : 'no'
    });
    setDirectDelete(direct);
  };
  const setFlag = (key: string, enabled: boolean) => {
    ConfigService.setReaderConfig(key, enabled ? "yes" : "no");
  };
  const shelfNames = Array.from(new Set<string>([...(ConfigService.getAllListConfig("sortedShelfList") || []), ...Object.keys(ConfigService.getAllMapConfig("shelfList") || {}), ...(startupShelf ? [startupShelf] : [])])).filter(Boolean);
  return <>
      <Section title="书库行为">
        <ToggleRow label="直接删除图书" description="开启后，从书架删除图书时不再进入回收站，并同步删除书架中的图书记录。" checked={directDelete} onChange={setDirectDeletion} />
        <ToggleRow label="导入后预缓存" description="导入完成后预生成阅读缓存，以缩短首次打开等待时间。" checked={precache} onChange={enabled => {
        setFlag("isPrecacheBook", enabled);
        setPrecache(enabled);
      }} />
        <ToggleRow label="导出时保留原文件名" checked={exportOriginalName} onChange={enabled => {
        setFlag("isExportOriginalName", enabled);
        setExportOriginalName(enabled);
      }} />
        <Select label="启动时打开书架" value={startupShelf ? 'shelf:' + startupShelf : '__off__'} onChange={next => {
        const value = next === '__off__' ? '' : next.slice(6);
        ConfigService.setReaderConfig('startupShelf', value);
        setStartupShelf(value);
      }} options={[{
        value: '__off__',
        label: '关闭'
      }, ...shelfNames.map(name => ({
        value: 'shelf:' + name,
        label: name
      }))]} />

      </Section>
    </>;
};
export const ReaderOsAdvancedSetting: React.FC = () => {
  const [aiEnabled, setAiEnabledState] = React.useState(ConfigService.getReaderConfig("isDisableAI") !== "yes");
  const [useOriginalName, setUseOriginalName] = React.useState(ConfigService.getReaderConfig("isUseOriginalName") === "yes");
  const [searchEngine, setSearchEngine] = React.useState(ConfigService.getReaderConfig("searchEngine") || (typeof navigator !== "undefined" && navigator.language === "zh-CN" ? "baidu" : "google"));
  const setAiEnabled = (enabled: boolean) => {
    ConfigService.setReaderConfig("isDisableAI", enabled ? "no" : "yes");
    setAiEnabledState(enabled);
  };
  return <div className={css.fields}>
      <Section title="功能">
        <ToggleRow label="启用 AI 功能" description="控制 Reader OS 阅读辅助中的 AI 能力。" checked={aiEnabled} onChange={setAiEnabled} />
        <ToggleRow label="使用文件名作为书名" checked={useOriginalName} onChange={enabled => {
        ConfigService.setReaderConfig("isUseOriginalName", enabled ? "yes" : "no");
        setUseOriginalName(enabled);
      }} />
        <Select label="默认搜索引擎" value={searchEngine} onChange={value => {
        ConfigService.setReaderConfig('searchEngine', value);
        setSearchEngine(value);
      }} options={searchList} />

      </Section>
      <Section title="高级阅读选项">
        <MoreSetting />
      </Section>
      <Section title="文本处理">
        <ChapterSetting />
        <TextSetting />
      </Section>
      {isElectron ? <Section title="本地词典">
          <DictSetting />
        </Section> : null}
    </div>;
};
