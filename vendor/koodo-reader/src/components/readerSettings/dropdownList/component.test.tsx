import DropdownList from "./component";

declare const jest: any;
declare const describe: any;
declare const it: any;
declare const expect: any;

jest.mock("../../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {
    getReaderConfig: () => "",
    getAllListConfig: () => [],
    getObjectConfig: () => ({}),
  },
  KookitConfig: {
    ContentRegxConfig: [],
    ConvertLangMap: {},
  },
}));
jest.mock("../../../utils/file/fontUtil", () => ({
  getMergedFontOptions: () =>
    Promise.resolve([{ label: "Built-in font", value: "Built-in font" }]),
}));

describe("Reader font controls", () => {
  it("opens local font management from the reader settings", () => {
    const handleSetting = jest.fn();
    const handleSettingMode = jest.fn();
    const dropdown = new (DropdownList as any)({
      t: (value: string) => value,
      currentBook: { key: "book", format: "EPUB" },
      isAuthed: false,
      renderBookFunc: jest.fn(),
      handleHideBackground: jest.fn(),
      handleTextOrientation: jest.fn(),
      handleSetting,
      handleSettingMode,
    });

    dropdown.handleManageFonts();

    expect(handleSetting).toHaveBeenCalledWith(true);
    expect(handleSettingMode).toHaveBeenCalledWith("font");
  });
});
