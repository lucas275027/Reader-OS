import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import ColorOption from "./component";

declare const jest: any;
declare const describe: any;
declare const beforeEach: any;
declare const afterEach: any;
declare const it: any;
declare const expect: any;

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {},
  HighlightUtil: class {
    saveNoteHighlightValue = () => undefined;
    buildHighlightPreviewStyle = () => ({});
  },
  KookitConfig: {
    HighlightPresetColors: {
      background: ["#FEF3CD"],
      underline: ["#4F86F7"],
      handdrawn: ["#E34A4A"],
    },
    HighlightStyleTypes: [
      { value: "background" },
      { value: "underline" },
      { value: "handdrawn", label: "手绘线" },
    ],
  },
}));

describe("ColorOption", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const clickUnderline = () => {
    const tabs = container.querySelectorAll<HTMLButtonElement>(
      ".note-highlight-style-control"
    );
    act(() => tabs[1].click());
  };

  it("creates one highlight when a style is selected", () => {
    const handleHighlight = jest.fn();
    const handleDigest = jest.fn();
    act(() => {
      root.render(
        <ColorOption
          highlight={{ styleType: "background", color: "#FEF3CD" }}
          isEdit={false}
          handleHighlight={handleHighlight}
          handleDigest={handleDigest}
        />
      );
    });

    clickUnderline();

    expect(handleHighlight).toHaveBeenCalledTimes(1);
    expect(handleHighlight).toHaveBeenCalledWith(
      expect.objectContaining({ styleType: "underline" })
    );
    expect(handleDigest).toHaveBeenCalledTimes(1);
    expect(handleDigest).toHaveBeenCalledWith({
      styleType: "underline",
      color: "#4F86F7",
    });
    expect(
      container.querySelector<HTMLButtonElement>(
        '.note-highlight-style-control[aria-pressed="true"]'
      )
    ).not.toBeNull();
  });

  it("changes an existing highlight style without creating a second record", () => {
    const handleHighlight = jest.fn();
    const handleDigest = jest.fn();
    act(() => {
      root.render(
        <ColorOption
          highlight={{ styleType: "background", color: "#FEF3CD" }}
          isEdit={true}
          handleHighlight={handleHighlight}
          handleDigest={handleDigest}
        />
      );
    });

    clickUnderline();

    expect(handleHighlight).toHaveBeenCalledTimes(1);
    expect(handleDigest).not.toHaveBeenCalled();
  });
});

it("applies the hand-drawn style to an existing highlight through the update callback",()=>{
 const host=document.createElement('div'),root=createRoot(host),onCommit=jest.fn(),handleDigest=jest.fn(),handleHighlight=jest.fn();
 try{act(()=>root.render(<ColorOption highlight={{styleType:'underline',color:'#4F86F7'}} isEdit handleHighlight={handleHighlight} handleDigest={handleDigest} onCommit={onCommit}/>));
 act(()=>host.querySelector<HTMLButtonElement>('[aria-label="手绘线"]')!.click());
 expect(onCommit).toHaveBeenCalledWith({styleType:'handdrawn',color:'#E34A4A'});expect(handleDigest).not.toHaveBeenCalled();
 }finally{act(()=>root.unmount());}
});
