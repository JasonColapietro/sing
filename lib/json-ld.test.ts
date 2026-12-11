import { describe, expect, it } from "vitest";
import { jsonLdScriptProps, serializeJsonLd } from "./json-ld";

describe("serializeJsonLd", () => {
  const hostile = {
    "@type": "Question",
    name: "Is </script><script>alert(1)</script> a <b>tag</b>?",
    text: "Tom & Jerry <!-- not a comment --> a\u2028b\u2029c",
    nested: [{ a: "</SCRIPT>" }, 1, null, true],
  };

  it("leaves no character that HTML or old JS parsers treat specially", () => {
    const out = serializeJsonLd(hostile);
    expect(out).not.toMatch(/[<>&\u2028\u2029]/);
    expect(out.toLowerCase()).not.toContain("</script");
    expect(out).not.toContain("<!--");
    expect(out).toContain("\\u003c/script\\u003e");
    expect(out).toContain("Tom \\u0026 Jerry");
    expect(out).toContain("a\\u2028b\\u2029c");
  });

  it("round-trips to the same value", () => {
    expect(JSON.parse(serializeJsonLd(hostile))).toEqual(hostile);
  });

  it("matches JSON.stringify for text with nothing to escape", () => {
    const plain = { "@context": "https://schema.org", "@type": "WebPage", name: "Vocal range — Adele's “Hello”" };
    expect(serializeJsonLd(plain)).toBe(JSON.stringify(plain));
  });

  it("refuses a value JSON cannot represent", () => {
    expect(() => serializeJsonLd(undefined)).toThrow(TypeError);
  });

  it("builds escaped script props", () => {
    const props = jsonLdScriptProps({ name: "</script>" });
    expect(props.type).toBe("application/ld+json");
    expect(props.dangerouslySetInnerHTML.__html).toBe('{"name":"\\u003c/script\\u003e"}');
  });
});
