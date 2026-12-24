import React from "react";
import SpeechDialog from "./component";
import { renderToStaticMarkup } from "react-dom/server";

declare const jest: any;
declare const describe: any;
declare const it: any;
declare const expect: any;

jest.mock("../../textToSpeech", () => (props: { isPlayerExpanded: boolean }) => (
  <div data-player-expanded={String(props.isPlayerExpanded)} />
));

describe("Reader Center speech panel", () => {
  it("opens as the full panel instead of the detached compact player", () => {
    const dialog = new (SpeechDialog as any)({
      isSettingOpen: false,
      isSettingLocked: false,
      isAboutOpen: false,
      currentBook: { key: "book-1", name: "测试书名" },
      handleSetting: jest.fn(),
      handleSpeechDialog: jest.fn(),
      handleFetchPlugins: jest.fn(),
      isAuthed: true,
      t: (value: string) => value,
      plugins: [{}],
    });

    const markup = renderToStaticMarkup(dialog.render());

    expect(markup).toContain("reader-center-speech-dialog-expanded");
    expect(markup).toContain('data-player-expanded="true"');
    expect(markup).not.toContain("reader-center-speech-dialog-compact");
  });

  it("uses the shared in-page popover anchor instead of viewport offsets", () => {
    const dialog = new (SpeechDialog as any)({
      isSettingOpen: false,
      isSettingLocked: false,
      isAboutOpen: false,
      currentBook: { key: "book-1", name: "测试书名" },
      handleSetting: jest.fn(),
      handleSpeechDialog: jest.fn(),
      handleFetchPlugins: jest.fn(),
      isAuthed: true,
      t: (value: string) => value,
      plugins: [{}],
    });

    const markup = renderToStaticMarkup(dialog.render());

    expect(markup).toContain("reader-center-speech-dialog-page-popover");
    expect(markup).not.toContain("right:65px");
    expect(markup).not.toContain("bottom:60px");
  });
});
