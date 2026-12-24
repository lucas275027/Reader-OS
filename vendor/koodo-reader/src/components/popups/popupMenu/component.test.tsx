import PopupMenu from "./component";

declare const jest: any;
declare const describe: any;
declare const beforeEach: any;
declare const it: any;
declare const expect: any;

const mockCreateHighlight = jest.fn(
  () => new Promise<void>(() => undefined)
);

jest.mock("../../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {
    getAllListConfig: () => [],
  },
  HighlightUtil: class {
    formatHighlightValue = (value: unknown) => value;
  },
}));
jest.mock("../../../utils/storage/databaseService", () => ({
  getRecord: () => Promise.resolve(null),
}));
jest.mock("../../../utils/reader/mouseEvent", () => ({
  getSelection: () => "",
  getSelectionSentence: () => "",
}));
jest.mock("../../../utils/reader/noteUtil", () => ({
  createHighlight: (options: unknown) => mockCreateHighlight(options),
}));
jest.mock("../../../utils/reader/readerCenterAnnotationBridge", () => ({
  postAnnotationUpsert: () => undefined,
}));
jest.mock("../popupOption", () => () => null);
jest.mock("../../colorOption", () => () => null);

jest.mock("../../../pages/reader/ReaderOverlayPortal", () => ({ __esModule: true, default: ({children}: any) => children }));

describe("Reader Center selection toolbar", () => {
  beforeEach(() => {
    mockCreateHighlight.mockClear();
  });

  const createMenu = () => {
    const menu = new (PopupMenu as any)({
      currentBook: { key: "book-1", format: "EPUB" },
      isOpenMenu: true,
      isChangeDirection: false,
      menuMode: "menu",
      highlight: { styleType: "background", color: "#f6c9c4" },
      rendition: {
        getPageSize: () => ({
          scrollTop: 0,
          height: 900,
          width: 1200,
          left: 0,
          top: 0,
          sectionWidth: 600,
          gap: 0,
        }),
      },
      htmlBook: { rendition: {} },
      rect: { left: 100, top: 100, bottom: 120, width: 120, height: 20 },
      noteKey: "",
      chapterDocIndex: 0,
      chapter: "序",
      readerMode: "double",
      handleNoteKey: jest.fn(),
      t: (value: string) => value,
      handleOpenMenu: jest.fn(),
      handleMenuMode: jest.fn(),
      handleChangeDirection: jest.fn(),
      handleRenderNoteFunc: jest.fn(),
      handleOriginalText: jest.fn(),
      handleOriginalSentence: jest.fn(),
      handleFetchNotes: jest.fn(),
    });
    menu.setState = (nextState: Record<string, unknown>, callback?: () => void) => {
      menu.state = { ...menu.state, ...nextState };
      callback?.();
    };
    return menu;
  };

  it("keeps the selection toolbar within a narrow and short content viewport", () => {
    const menu = createMenu();
    const oldWidth = window.innerWidth, oldHeight = window.innerHeight;
    Object.defineProperty(window, "innerWidth", {configurable: true, value: 320});
    Object.defineProperty(window, "innerHeight", {configurable: true, value: 200});
    try {
      const point = menu.getHtmlPosition({left: 900, top: 780, bottom: 800, width: 120, height: 20});
      expect(point.posX).toBeGreaterThanOrEqual(12);
      expect(point.posY).toBeGreaterThanOrEqual(12);
      expect(point.posY + 82).toBeLessThanOrEqual(188);
    } finally {
      Object.defineProperty(window, "innerWidth", {configurable: true, value: oldWidth});
      Object.defineProperty(window, "innerHeight", {configurable: true, value: oldHeight});
    }
  });

  it("opens line style and color choices from the highlight action", () => {
    const menu = createMenu();
    const initialContainer = menu.render().props.children;
    const initialChildren = initialContainer.props.children;
    const toolbar = initialChildren[0].props.children;

    toolbar.props.handleHighlightPickerToggle?.();

    const openContainer = menu.render().props.children;
    const openChildren = openContainer.props.children;
    expect(openContainer.props.className).toContain("has-highlight-options");
    expect(openChildren[1]).not.toBeNull();
  });
  it("dismisses selection when pagination changes the source page", () => {
    const menu = createMenu();
    menu.UNSAFE_componentWillReceiveProps({...menu.props, chapterDocIndex: 1});
    expect(menu.props.handleOpenMenu).toHaveBeenLastCalledWith(false);
  });
  it("positions only its own menu without revealing the reference preview", () => {
    const menu = createMenu();
    const reference = document.createElement("div"); reference.className = "popup-menu-container popup-ref-container"; reference.style.display = "none";
    const selection = document.createElement("div"); selection.className = "popup-menu-container";
    document.body.append(reference, selection);
    try {
      menu.menuElement = {current: selection};
      menu.showMenu();
      expect(reference.style.display).toBe("none");
      expect(selection.style.position).toBe("fixed");
    } finally { reference.remove(); selection.remove(); }
  });
  it("opens a fresh highlight selection on another page", () => {
    const menu = createMenu();
    menu.UNSAFE_componentWillReceiveProps({...menu.props, chapterDocIndex: 1, noteKey: "new-highlight", rect: {...menu.props.rect, left: 200}});
    expect(menu.props.handleOpenMenu).toHaveBeenLastCalledWith(true);
  });
  it("binds scroll dismissal to an iframe loaded after the menu mounts", () => {
    const menu = createMenu();
    menu.componentDidMount();
    const area = document.createElement("div"); area.id = "page-area";
    const iframe = document.createElement("iframe"); area.append(iframe); document.body.append(area);
    try {
      menu.showMenu();
      iframe.contentDocument!.dispatchEvent(new Event("scroll"));
      expect(menu.props.handleOpenMenu).toHaveBeenLastCalledWith(false);
    } finally { menu.componentWillUnmount(); area.remove(); }
  });

  it("creates a new highlight once with the value selected in the picker", () => {
    const menu = createMenu();
    const underline = { styleType: "underline", color: "#4F86F7" };

    void menu.handleDigest(underline);
    void menu.handleDigest({ styleType: "background", color: "#FEF3CD" });

    expect(mockCreateHighlight).toHaveBeenCalledTimes(1);
    expect(mockCreateHighlight.mock.calls[0][0].color).toEqual(underline);
  });
});
