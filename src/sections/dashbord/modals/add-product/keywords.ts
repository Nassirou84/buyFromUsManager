/** Same limits as the api (KeywordNormalizer). */
export const MAX_KEYWORDS = 30;
export const MAX_KEYWORD_LENGTH = 50;

const keyOf = (keyword: string): string => keyword.toLocaleLowerCase();

/** Trims, collapses inner spaces and cuts a keyword; '' when nothing is left. */
export const cleanKeyword = (raw: string): string => raw.replace(/\s+/g, ' ').trim().slice(0, MAX_KEYWORD_LENGTH).trim();

/** Appends keywords, skipping empty ones and the ones already there whatever their case, up to MAX_KEYWORDS. */
export const mergeKeywords = (list: string[], additions: string[]): string[] => {
  const next = [...list];
  const seen = new Set(list.map(keyOf));
  additions.forEach((raw) => {
    const keyword = cleanKeyword(raw);
    if (!keyword || seen.has(keyOf(keyword)) || next.length >= MAX_KEYWORDS) return;
    seen.add(keyOf(keyword));
    next.push(keyword);
  });
  return next;
};

/** Adds what the admin typed; several keywords at once when separated by commas. */
export const addKeywords = (list: string[], typed: string): string[] => mergeKeywords(list, typed.split(','));

export const removeKeyword = (list: string[], keyword: string): string[] => list.filter((k) => k !== keyword);

/**
 * When the admin picks another subcategory, the product swaps the previous subcategory's default keywords for the
 * new one's, and keeps the ones the admin added by hand.
 */
export const switchSubcategoryKeywords = (current: string[], previousDefaults: string[], nextDefaults: string[]): string[] => {
  const previous = new Set(previousDefaults.map(keyOf));
  return mergeKeywords(
    mergeKeywords([], nextDefaults),
    current.filter((k) => !previous.has(keyOf(k))),
  );
};
