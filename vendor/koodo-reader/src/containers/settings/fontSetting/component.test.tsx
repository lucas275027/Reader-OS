import FontSetting from "./component";

declare const jest: any;
declare const describe: any;
declare const it: any;
declare const expect: any;

jest.mock("../../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {
    getReaderConfig: () => "",
  },
}));
jest.mock("../../../utils/file/fontUtil", () => ({
  __esModule: true,
  default: {
    getFontIds: () => [],
  },
  translateFontName: (value: string) => value,
  translateFontStyle: (value: string) => value,
}));
jest.mock("../../../constants/fontConfig", () => ({
  ChineseFonts: [{ id: "remote", fontFamily: "Remote", fontName: "Remote" }],
  NonChineseFonts: [],
}));
jest.mock("../../../utils/reader/launchUtil", () => ({
  applyCustomSystemFont: () => Promise.resolve(),
}));

describe("Reader Center font management", () => {
  it("does not expose upstream online font downloads", () => {
    const setting = new (FontSetting as any)({
      t: (value: string) => value,
    });

    expect(JSON.stringify(setting.render())).not.toContain(
      "font-featured-section"
    );
  });
});
