import { activateReaderCenterSpeechEntry } from "./readerCenterSpeechEntry";

declare const describe: any;
declare const it: any;
declare const expect: any;
declare const jest: any;

describe("Reader Center speech entry", () => {
  it("opens the unified speech panel when the rail entry is inactive", () => {
    document.body.innerHTML =
      '<nav aria-label="阅读菜单"><button aria-label="朗读" aria-pressed="false"></button></nav>';
    const button = document.querySelector(
      'button[aria-label="朗读"]'
    ) as HTMLButtonElement;
    const onClick = jest.fn();
    const fallback = jest.fn();
    button.addEventListener("click", onClick);

    activateReaderCenterSpeechEntry(document, fallback);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(fallback).not.toHaveBeenCalled();
  });

  it("does not collapse an already active speech panel", () => {
    document.body.innerHTML =
      '<nav aria-label="阅读菜单"><button aria-label="朗读" aria-pressed="true"></button></nav>';
    const button = document.querySelector(
      'button[aria-label="朗读"]'
    ) as HTMLButtonElement;
    const onClick = jest.fn();
    const fallback = jest.fn();
    button.addEventListener("click", onClick);

    activateReaderCenterSpeechEntry(document, fallback);

    expect(onClick).not.toHaveBeenCalled();
    expect(fallback).not.toHaveBeenCalled();
  });

  it("falls back to legacy speech visibility when the rail is unavailable", () => {
    document.body.innerHTML = "";
    const fallback = jest.fn();

    activateReaderCenterSpeechEntry(document, fallback);

    expect(fallback).toHaveBeenCalledTimes(1);
  });
});
