import {
  reconcileVaultInventory,
  planVaultImports,
  filterVaultBooks,
} from "./vaultInventory";
declare const describe: any, it: any, expect: any;
const hashA = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  hashB = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const books = [
  { key: "a", md5: hashA, format: "EPUB" },
  { key: "b", md5: hashB, format: "EPUB" },
  { key: "weread-a", md5: "", format: "WEREAD" },
];
const entries = [
  {
    path: "Reader Center/Books/renamed.epub",
    name: "renamed.epub",
    size: 10,
    md5: hashA,
  },
];
describe("vault bookshelf reconciliation", () => {
  it("hides cached orphans but never removes records or unrelated WeRead books", () => {
    const before = JSON.stringify(books);
    expect(reconcileVaultInventory(books, entries)).toEqual(["b"]);
    expect(JSON.stringify(books)).toBe(before);
    expect(filterVaultBooks(books, ["b"], false).map((b) => b.key)).toEqual([
      "a",
      "weread-a",
    ]);
    expect(filterVaultBooks(books, ["b"], true)).toEqual(books);
  });
  it("renames use the existing hash identity; restoring the file restores the same key", () => {
    expect(planVaultImports(books, entries)).toEqual([]);
    expect(
      reconcileVaultInventory(books, [
        ...entries,
        { ...entries[0], path: "Reader Center/Books/b.epub", md5: hashB },
      ])
    ).toEqual([]);
  });
  it("does not commit when an expected book failed to import", () => {
    expect(() => reconcileVaultInventory([books[1]], entries)).toThrow(
      /incomplete/
    );
  });
  it("validates inventory scope before marking anything missing", () => {
    expect(() =>
      reconcileVaultInventory(books, [
        { ...entries[0], path: "../outside.epub" },
      ])
    ).toThrow(/Invalid/);
    expect(() =>
      reconcileVaultInventory(books, [{ ...entries[0], md5: "bad" }])
    ).toThrow(/Invalid/);
  });
  it("handles an intentionally empty Books folder without destroying cached records", () => {
    expect(reconcileVaultInventory(books, [])).toEqual(["a", "b"]);
    expect(books).toHaveLength(3);
  });
});
it('does not reimport a purged book while its original is still in the watched folder',()=>{
 expect(planVaultImports([],entries,[hashA])).toEqual([]);
 expect(reconcileVaultInventory([],entries,[hashA])).toEqual([]);
 expect(planVaultImports([],entries,[])).toEqual([hashA]);
});
it('recognizes the existing lowercase book folder with the same deletion identity',()=>{
 const lower=[{...entries[0],path:'Reader Center/book/renamed.epub'}];
 expect(planVaultImports([],lower,[hashA])).toEqual([]);
 expect(()=>planVaultImports([],[{...entries[0],path:'Reader Center/book/../outside.epub'}])).toThrow(/Invalid/);
});

it('accepts relocated vault data and rejects absolute or hidden paths', () => {
 expect(planVaultImports([], [{...entries[0],path:'30 Resources/Reader Center/Books/test.epub'}])).toEqual([hashA]);
 for(const path of ['/Users/me/Books/test.epub','C:/Books/test.epub','.obsidian/Books/test.epub','x/../Books/test.epub']) {
   expect(()=>planVaultImports([],[{...entries[0],path}])).toThrow(/Invalid/);
 }
});
