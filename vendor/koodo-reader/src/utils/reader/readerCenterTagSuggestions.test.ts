import {
  normalizeTagSuggestionResult,
} from "./readerCenterTagSuggestions";

declare const describe: any;
declare const it: any;
declare const expect: any;

describe("Reader Center tag suggestions", () => {
  it("accepts only validated host tags and removes existing duplicates", () => {
    expect(
      normalizeTagSuggestionResult(
        { tags: ["结构化思维", "MECE", "结构化思维"], message: "" },
        ["MECE"]
      )
    ).toEqual({ tags: ["结构化思维"], message: "" });
  });
});
