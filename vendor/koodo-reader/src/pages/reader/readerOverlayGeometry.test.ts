import { clampOverlayRect } from "./readerOverlayGeometry";
declare const test: any, expect: any;
test("overlays avoid all viewport edges including a short viewport", () => {
  expect(clampOverlayRect({left: -100, top: -20, right: 0, bottom: 0}, {width: 280, height: 82}, {width: 320, height: 200}, 12)).toEqual({left: 12, top: 12});
  expect(clampOverlayRect({left: 900, top: 800, right: 1020, bottom: 820}, {width: 280, height: 82}, {width: 320, height: 200}, 12)).toEqual({left: 28, top: 106});
});
