import { describe, expect, it } from "vitest";
import { withoutQuery } from "./site-analytics";

describe("withoutQuery", () => {
  it("records the page without its query or fragment", () => {
    expect(withoutQuery({ type: "pageview", url: "https://sing.suedeai.ai/range?note=C4#result" })).toEqual({
      type: "pageview",
      url: "https://sing.suedeai.ai/range",
    });
  });
});
