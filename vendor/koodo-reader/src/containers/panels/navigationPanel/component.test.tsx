import * as navigationPanel from "./component";



declare const jest: any;
declare const describe: any;
declare const it: any;
declare const expect: any;
jest.mock("../../../reader-ui/library/BookInspector",()=>({BookCover:()=>null,BookProgress:()=>null}));

jest.mock("../../lists/contentList", () => () => null);
jest.mock("../../lists/navList", () => () => null);
jest.mock("../../../components/searchBox", () => () => null);
jest.mock("../../../components/emptyCover", () => () => null);
jest.mock("../../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {
    getReaderConfig: require("@jest/globals").jest.fn(() => ""),
    getAllListConfig: require("@jest/globals").jest.fn(() => []),
  },
  HighlightUtil: class {},
}));
jest.mock("../../../utils/file/coverUtil", () => ({
  __esModule: true,
  default: {},
}));
jest.mock("../../../utils/reader/mouseEvent", () => ({
  NAV_TAB_SELECT_EVENT: "reader-center:select-nav-tab",
  NAV_TAB_TOGGLE_EVENT: "reader-center:toggle-nav-tab",
  READING_PANEL_TOGGLE_EVENT: "reader-center:toggle-panels",
  openReadingPanel: require("@jest/globals").jest.fn(),
}));

describe("Reader Center navigation tabs", () => {
  it("moves through tabs with desktop keyboard conventions", () => {
    const getNavigationTabForKey = (navigationPanel as any)
      .getNavigationTabForKey;

    expect(typeof getNavigationTabForKey).toBe("function");
    expect(getNavigationTabForKey("contents", "ArrowRight")).toBe("bookmarks");
    expect(getNavigationTabForKey("contents", "ArrowLeft")).toBe("highlights");
    expect(getNavigationTabForKey("notes", "Home")).toBe("contents");
    expect(getNavigationTabForKey("bookmarks", "End")).toBe("highlights");
    expect(getNavigationTabForKey("contents", "Enter")).toBeNull();
  });
});
