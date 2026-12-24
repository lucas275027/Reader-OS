import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { Provider } from "react-redux";
import { createStore } from "redux";
import SettingPanel from "./component";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";

declare const jest: any, describe: any, it: any, expect: any, beforeEach: any, afterEach: any;

// Keep actual controls and persistence. PDF/network engines and OS font discovery
// are outside this panel test and cannot execute in jsdom's CommonJS environment.
jest.mock("webdav/dist/web/index.js", () => ({}));
jest.mock("sse.js", () => ({}));
jest.mock("../../../assets/lib/kookit.min", () => ({}));
jest.mock("../../../utils/file/fontUtil", () => ({
  getMergedFontOptions: async () => [
    { label: "Built-in font", value: "Built-in font" },
    { label: "Test Serif", value: "Test Serif" },
  ],
}));
jest.mock("react-i18next", () => ({
  Trans: ({ children }: any) => children,
  withTranslation: () => (Component: any) => (props: any) =>
    <Component {...props} t={(text: string) => text} />,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

describe("Compact Aa settings", () => {
  let container: HTMLDivElement;
  let root: Root;
  let renders: number;
  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    renders = 0;
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });
  async function mount(format = "EPUB") {
    const currentBook = { key: "compact-test", format };
    const renderBookFunc = () => { renders++; };
    const store = createStore((state: any = {
      book: { currentBook, renderBookFunc },
      reader: { readerMode: "double", scale: "1", margin: 0, htmlBook: null },
      manager: { isAuthed: false, plugins: [] },
    }) => state);
    await act(async () => {
      root.render(<Provider store={store}><SettingPanel {...{
        currentBook: currentBook as any, renderBookFunc, readerMode: "double",
        backgroundColor: "", isSettingLocked: false, handleSettingLock: () => {}, t: (s: string) => s,
      }} /></Provider>);
    });
  }
  function select(label: string, value: string) {
    const control = container.querySelector(`select[aria-label="${label}"]`) as HTMLSelectElement;
    expect(control).not.toBeNull();
    act(() => { control.value = value; control.dispatchEvent(new Event("change", { bubbles: true })); });
  }
  it("shows the common settings before one closed advanced group, without dropping options", async () => {
    await mount();
    const groups = container.querySelectorAll(".reader-appearance-group");
    expect(groups.length).toBe(3);
    const advanced = groups[2] as HTMLDetailsElement;
    expect(advanced.tagName).toBe("DETAILS");
    expect(advanced.open).toBe(false);
    expect(groups[1].querySelector('select[aria-label="Default font family"]')).not.toBeNull();
    expect(groups[1].querySelector('select[aria-label="Book layout"]')).not.toBeNull();
    expect(groups[1].querySelectorAll('input[type="range"]').length).toBe(2);
    expect(groups[1].querySelector('input[aria-label="Page width"]')).not.toBeNull();
    expect(groups[1].querySelector('input[type="number"]')).toBeNull();
    expect(advanced.querySelector('select[aria-label="Code highlighting"]')).not.toBeNull();
    expect(advanced.querySelector('select[aria-label="CJK font family"]')).not.toBeNull();
    expect(container.querySelectorAll('select[aria-label="Book layout"]').length).toBe(1);
  });
  it("keeps font and layout choices, and does not overwrite them when expanding advanced", async () => {
    ConfigService.setReaderConfig("fontFamily", "Test Serif");
    ConfigService.setReaderConfig("bookLayout", "heti");
    await mount();
    expect((container.querySelector('select[aria-label="Default font family"]') as HTMLSelectElement)?.value).toBe("Test Serif");
    select("Book layout", "kookit");
    select("Default font family", "Built-in font");
    expect(ConfigService.getReaderConfig("bookLayout")).toBe("kookit");
    expect(ConfigService.getReaderConfig("fontFamily")).toBe("");
    expect(renders).toBe(2);
    act(() => { (container.querySelector("details.reader-appearance-group summary") as HTMLElement).click(); });
    expect(container.querySelector("details.reader-appearance-group")?.hasAttribute("open")).toBe(true);
    expect(ConfigService.getReaderConfig("bookLayout")).toBe("kookit");
    expect(renders).toBe(2);
  });
  it("offers four common themes and preserves access to the other presets", async () => {
    await mount();
    const presets = container.querySelector(".reader-common-themes");
    expect(presets?.querySelectorAll("button").length).toBe(4);
    expect(container.querySelectorAll("button.preset-theme-item").length).toBe(20);
    act(() => { (presets?.querySelector('[aria-label="护眼"]') as HTMLElement).click(); });
    expect(ConfigService.getReaderConfig("backgroundColor")).toBe("rgba(197, 231, 207,1)");
    expect(ConfigService.getReaderConfig("textColor")).toBe("rgba(54, 80, 62,1)");
    expect(presets?.querySelector('[aria-label="护眼"]')?.getAttribute("aria-pressed")).toBe("true");
  });
  it("keeps PDF-specific page modes without displaying unsupported font controls", async () => {
    await mount("PDF");
    expect(container.querySelector('select[aria-label="Default font family"]')).toBeNull();
    const single = container.querySelector('button[aria-label="Single page"]') as HTMLElement;
    expect(single).not.toBeNull();
    act(() => single.click());
    expect(ConfigService.getReaderConfig("pdfReaderMode")).toBe("single");
    expect(ConfigService.getReaderConfig("readerMode")).toBeFalsy();
    expect(renders).toBe(1);
  });
  it("commits the compact font size for both pointer and keyboard input", async () => {
    await mount();
    const slider = container.querySelector('input[aria-label="Font size"]') as HTMLInputElement;
    expect(slider).not.toBeNull();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setValue.call(slider, "24");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      slider.dispatchEvent(new Event("pointerup", { bubbles: true }));
    });
    expect(ConfigService.getReaderConfig("fontSize")).toBe("24");
    expect(container.querySelector("output")?.textContent).toBe("24");
    expect(renders).toBe(1);
    act(() => {
      setValue.call(slider, "25");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      slider.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true }));
    });
    expect(ConfigService.getReaderConfig("fontSize")).toBe("25");
    expect(renders).toBe(2);
  });
  it("commits compact page width without exposing a duplicate numeric field", async () => {
    await mount();
    const slider = container.querySelector('input[aria-label="Page width"]') as HTMLInputElement;
    expect(slider).not.toBeNull();
    expect(slider.closest(".reader-font-size")?.querySelector('input[type="number"]')).toBeNull();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setValue.call(slider, "1.4");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      slider.dispatchEvent(new Event("pointerup", { bubbles: true }));
    });
    expect(ConfigService.getReaderConfig("scale")).toBe("1.4");
    expect(slider.closest(".reader-font-size")?.querySelector("output")?.textContent).toBe("1.4");
    expect(renders).toBe(1);
  });
  it("clears the preset selection when custom text color no longer matches", async () => {
    await mount();
    const preset = container.querySelector('.reader-common-themes [aria-label="护眼"]') as HTMLElement;
    act(() => preset.click());
    expect(preset.getAttribute("aria-pressed")).toBe("true");
    const textColors = container.querySelectorAll(".reader-appearance-advanced .background-color-list")[1];
    act(() => (textColors.children[1] as HTMLElement).click());
    expect(ConfigService.getReaderConfig("textColor")).toBe("rgba(0,0,0,1)");
    expect(preset.getAttribute("aria-pressed")).toBe("false");
  });
});
