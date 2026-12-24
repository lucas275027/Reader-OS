import {
  READER_CENTER_PRODUCT,
  sanitizeReaderCenterText,
} from "./readerCenterProduct";

declare const describe: (name: string, callback: () => void) => void;
declare const expect: (value: unknown) => {
  toBe(expected: unknown): void;
};
declare const it: (name: string, callback: () => void) => void;

describe("Reader Center product text", () => {
  it("removes upstream product names from translated UI copy", () => {
    expect(sanitizeReaderCenterText("Koodo Reader / Koodo Sync")).toBe(
      "Lucas Reader OS / Lucas Reader OS Sync",
    );
  });

  it("uses an owned wordmark without an upstream website link", () => {
    expect(READER_CENTER_PRODUCT.brandPresentation).toBe("wordmark");
    expect(READER_CENTER_PRODUCT.allowExternalBrandLink).toBe(false);
  });
});
