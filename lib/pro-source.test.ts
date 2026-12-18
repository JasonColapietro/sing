import { describe, expect, it } from "vitest";
import { isProSource, proBuyHref, proSourceFromSearch } from "./pro-source";

describe("pro source", () => {
  it("tags the buy link only with a listed source", () => {
    expect(proBuyHref()).toBe("/pro#buy");
    expect(proBuyHref("range-result")).toBe("/pro?from=range-result#buy");
  });

  it("reads back only listed sources", () => {
    expect(proSourceFromSearch("?from=practice")).toBe("practice");
    expect(proSourceFromSearch("?from=https://evil.example")).toBeNull();
    expect(proSourceFromSearch("?checkout=cancelled")).toBeNull();
    expect(proSourceFromSearch("")).toBeNull();
  });

  it("rejects anything that is not a listed string", () => {
    expect(isProSource("range-result")).toBe(true);
    expect(isProSource("Range-Result")).toBe(false);
    expect(isProSource(1)).toBe(false);
    expect(isProSource(undefined)).toBe(false);
  });
});
