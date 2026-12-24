import { getLogicalPaginationSpreadWidth } from "./logicalPaginationWidth";

declare const describe: any;
declare const it: any;
declare const expect: any;

describe("logical pagination width", () => {
  it("is deterministic and independent from reader presentation mode", () => {
    const width = getLogicalPaginationSpreadWidth(1600, "1", 20);
    expect(width).toBe(getLogicalPaginationSpreadWidth(1600, "1", 20));
  });

  it("changes when the page-width setting changes", () => {
    expect(getLogicalPaginationSpreadWidth(1600, "0.7", 20)).not.toBe(
      getLogicalPaginationSpreadWidth(1600, "1.1", 20),
    );
  });

  it("changes when the reader viewport or margin changes", () => {
    expect(getLogicalPaginationSpreadWidth(1400, "1", 20)).not.toBe(
      getLogicalPaginationSpreadWidth(1600, "1", 20),
    );
    expect(getLogicalPaginationSpreadWidth(1600, "1", 60)).not.toBe(
      getLogicalPaginationSpreadWidth(1600, "1", 20),
    );
  });

  it("returns a positive 12px-aligned hidden spread width", () => {
    const width = getLogicalPaginationSpreadWidth(900, "1.3", 80);
    expect(width).toBeGreaterThan(0);
    expect(width % 12).toBe(0);
  });
});
