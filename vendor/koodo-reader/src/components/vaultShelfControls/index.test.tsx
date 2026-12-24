import React, { act } from "react";
import { createRoot } from "react-dom/client";
import VaultShelfControls from "./index";
declare const jest: any, describe: any, it: any, expect: any;
const mockValues: Record<string, string> = {
  readerCenterMissingBooks: '["old"]',
};
jest.mock("../../assets/lib/kookit-extra-browser.min", () => ({
  ConfigService: {
    getItem: (k: string) => mockValues[k] || "",
    setItem: (k: string, v: string) => {
      mockValues[k] = v;
    },
  },
}));
jest.mock("../../reader-ui/primitives/Controls",()=>({Button:({variant,tone,...props}:any)=><button {...props}/>}));
describe("bookshelf refresh controls", () => {
  it("offers manual refresh and a reversible missing-file view", () => {
    const root = document.createElement("div");
    document.body.append(root);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const reactRoot = createRoot(root);
    const change = jest.fn();
    const post = jest.spyOn(window.parent, "postMessage");
    try {
      act(() => {
        reactRoot.render(<VaultShelfControls onChange={change} />);
      });
      const refresh = root.querySelector<HTMLButtonElement>(
        'button[aria-label="刷新书架"]'
      );
      expect(refresh).not.toBeNull();
      act(() => {
        refresh!.click();
      });
      expect(post).toHaveBeenCalledWith(
        { type: "reader-center:refresh-library", force: true },
        "*"
      );
      const missing = root.querySelector<HTMLButtonElement>(
        'button[aria-label="显示或隐藏缺失文件"]'
      );
      expect(missing!.textContent).toContain("1");
      act(() => {
        missing!.click();
      });
      expect(mockValues.readerCenterShowMissingBooks).toBe("yes");
      expect(mockValues.readerCenterMissingBooks).toBe('["old"]');
      expect(change).toHaveBeenCalledTimes(1);
    } finally {
      act(() => {
        reactRoot.unmount();
      });
      root.remove();
      post.mockRestore();
    }
  });
});

it('opens the recycle bin from the settings maintenance section',()=>{
 const host=document.createElement('div'),root=createRoot(host),open=jest.fn();
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 act(()=>root.render(<VaultShelfControls onChange={()=>{}} onOpenTrash={open}/>));
 const button=host.querySelector<HTMLButtonElement>('button[aria-label="打开回收站"]');
 expect(button).not.toBeNull();act(()=>button!.click());expect(open).toHaveBeenCalledTimes(1);
 expect(host.textContent).toContain('书库维护');
 act(()=>root.unmount());
});
