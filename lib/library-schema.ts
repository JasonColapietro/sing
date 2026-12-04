import { AUTHOR_ID } from "./author";
import { ORG_ID } from "./organization";
import { BOOKS } from "./pro-inventory";
import { SITE_URL } from "./site";
import workbooks from "./workbooks.json";

export const LIBRARY_BOOKS = [...BOOKS, ...workbooks];

export function bookActionPath(slug: string) {
  return `/pro/books/${slug}`;
}

export const PRO_ID = `${SITE_URL}/pro#product`;

// Point to the public reading page or workbook card. The downloads themselves
// require membership, so they have no public contentUrl.
export function edition(slug: string, href?: string) {
  const url = href ? `${SITE_URL}${href}` : `${SITE_URL}/pro#${slug}`;
  return {
    "@type": "Book",
    "@id": href ? `${url}#book` : url,
    url,
    image: `${SITE_URL}/covers/${slug}.webp`,
    bookFormat: "https://schema.org/EBook",
    encodingFormat: "application/pdf",
    inLanguage: "en",
    isAccessibleForFree: false,
  };
}

export const LIBRARY_NODES = LIBRARY_BOOKS.map((book) => ({
  ...edition(book.slug, "href" in book ? book.href : undefined),
  name: book.title,
  description: book.description,
  ...("href" in book ? { author: { "@id": AUTHOR_ID } } : { keywords: book.topic }),
  publisher: { "@id": ORG_ID },
  isPartOf: { "@id": PRO_ID },
}));
