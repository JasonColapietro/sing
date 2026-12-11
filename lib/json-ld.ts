/**
 * The one way to put structured data into an inline
 * `<script type="application/ld+json">`.
 *
 * `JSON.stringify` alone is not safe there: the HTML parser ends the script at
 * the first `</script` whatever the JSON says, so a guide body, singer note or
 * FAQ answer containing that text (or `<!--`) would cut the markup short and
 * spill the rest into the page. Escaping `<`, `>` and `&` as `\u003c`,
 * `\u003e` and `\u0026` keeps every such sequence out of the HTML while the
 * parsed JSON stays identical. U+2028 and U+2029 are valid in JSON but end a
 * line in older JavaScript parsers, so they are escaped as well.
 */

const UNSAFE = /[<>&\u2028\u2029]/g;
const ESCAPES: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

/** JSON for an inline ld+json script: `JSON.parse` of it equals the input. */
export function serializeJsonLd(data: unknown): string {
  const json = JSON.stringify(data);
  if (json === undefined) throw new TypeError("JSON-LD must be a JSON value");
  return json.replace(UNSAFE, (ch) => ESCAPES[ch]);
}

/**
 * Props for the script element, so a page writes
 * `<script {...jsonLdScriptProps(data)} />` and cannot forget the escaping.
 */
export function jsonLdScriptProps(data: unknown) {
  return {
    type: "application/ld+json",
    dangerouslySetInnerHTML: { __html: serializeJsonLd(data) },
  } as const;
}
