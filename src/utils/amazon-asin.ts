// Amazon product ids (ASIN): 10 characters, uppercase letters and digits (books use their ISBN-10).
const ASIN = /^[A-Z0-9]{10}$/;
// Path segments followed by the ASIN in Amazon product links:
// /dp/B0…, /gp/product/B0…, /gp/aw/d/B0…, /product/B0…, /exec/obidos/ASIN/B0…, /o/ASIN/B0…
const PATH_PATTERNS = [/\/dp\/([A-Z0-9]{10})(?:[/?#]|$)/i, /\/(?:gp\/product|gp\/aw\/d|product|obidos\/asin|o\/asin)\/([A-Z0-9]{10})(?:[/?#]|$)/i];

/**
 * The ASIN in an Amazon product link, or '' when the link is not an Amazon product page.
 * Short links (a.co, amzn.to) only redirect to the product, so they carry no ASIN.
 */
export const asinFromAmazonUrl = (link: string | null | undefined): string => {
  if (!link) return '';
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return '';
  }
  if (!/(^|\.)amazon\.[a-z.]+$/i.test(url.hostname)) return '';

  for (const pattern of PATH_PATTERNS) {
    const match = decodeURIComponent(url.pathname).match(pattern);
    if (match) return match[1].toUpperCase();
  }
  const param = (url.searchParams.get('asin') ?? url.searchParams.get('ASIN') ?? '').toUpperCase();
  return ASIN.test(param) ? param : '';
};
