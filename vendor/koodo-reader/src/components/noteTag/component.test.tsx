import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import NoteTag from "./component";

declare const jest: any, describe: any, it: any, expect: any, beforeEach: any, afterEach: any;

let mockNoteTags = ["供应链", "战略思维", "四大原则"];

jest.mock("../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {
    getAllListConfig: () => mockNoteTags,
    setListConfig: () => undefined,
    deleteListConfig: (tag: string) => {
      mockNoteTags = mockNoteTags.filter((item) => item !== tag);
    },
  },
}));
jest.mock("react-i18next", () => ({
  Trans: ({ children }: any) => children,
}));
jest.mock("../deleteIcon", () => () => null);

describe("NoteTag annotation controls", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockNoteTags = ["供应链", "战略思维", "四大原则"];
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("always exposes standard-tag deletion and preserves other current tags", async () => {
    const handleTag = jest.fn();
    await act(async () => {
      root.render(
        <NoteTag
          {...({
            tag: ["供应链"],
            handleTag,
            isShowPopupNote: true,
          } as any)}
        />,
      );
    });

    const remove = container.querySelector<HTMLButtonElement>(
      '[aria-label="删除标准标签 战略思维"]',
    );
    expect(remove).not.toBeNull();
    act(() => remove!.click());

    expect(handleTag).toHaveBeenCalledWith(["供应链"]);
    expect(container.textContent).not.toContain("战略思维");
  });
});
