import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bookActionPath, LIBRARY_BOOKS } from "@/lib/library-schema";
import { MONTHLY_SIGNUP_END } from "@/lib/pro-shared";
import { SITE_URL } from "@/lib/site";
import BookActionPage, { generateMetadata } from "./page";

vi.mock("server-only", () => ({}));
const member = vi.hoisted(() => ({ active: false }));
vi.mock("@/lib/pro", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/pro")>()),
  useProState: () => ({ active: member.active, plan: member.active ? "monthly" : null }),
}));

describe("Book Actions landing pages", () => {
  afterEach(() => {
    member.active = false;
    vi.restoreAllMocks();
  });

  it.each(LIBRARY_BOOKS)("offers $title directly and unlocks its own PDF for members", async ({ slug, title }) => {
    vi.spyOn(Date, "now").mockReturnValue(MONTHLY_SIGNUP_END - 1);
    const props = { params: Promise.resolve({ slug }) };
    const url = `${SITE_URL}${bookActionPath(slug)}`;
    expect((await generateMetadata(props)).alternates?.canonical).toBe(url);
    const page = await BookActionPage(props);
    const html = renderToStaticMarkup(page);
    expect(html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1]).toBe(title);
    expect(html).toContain(`src="/covers/${slug}.webp"`);
    expect(html).toContain("Subscribe for $4.99/month");
    expect(html).toContain("Get lifetime Pro: $79 once");
    expect(html).not.toContain("Download the PDF");
    member.active = true;
    const owned = renderToStaticMarkup(page);
    expect(owned).toContain(`aria-label="Download the PDF of ${title}"`);
    expect(owned).not.toContain("Subscribe for $4.99/month");
  });

  it("keeps the lifetime action when monthly signup closes", async () => {
    vi.spyOn(Date, "now").mockReturnValue(MONTHLY_SIGNUP_END);
    const page = await BookActionPage({ params: Promise.resolve({ slug: LIBRARY_BOOKS[0].slug }) });
    const html = renderToStaticMarkup(page);
    expect(html).not.toContain("Subscribe for $4.99/month");
    expect(html).toContain("Get lifetime Pro: $79 once");
  });

  it("rejects unknown editions", async () => {
    await expect(BookActionPage({ params: Promise.resolve({ slug: "unknown" }) })).rejects.toThrow(/404/);
  });
});
