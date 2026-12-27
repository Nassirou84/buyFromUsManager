import prompts from './image-prompts.json';

type CategoryPrompts = { default: string; subcategories: Record<string, string> };

// Titles are editable in the dashboard, so ignore case, accents and extra spaces.
const normalize = (title: string): string =>
  title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

const find = <T,>(entries: Record<string, T>, title: string): T | undefined =>
  Object.entries(entries).find(([key]) => normalize(key) === normalize(title))?.[1];

/** The image instructions suggested for a product's category; empty when the category has none. */
export const imagePromptFor = (category?: string, subcategory?: string): string => {
  const entry = category ? find<CategoryPrompts>(prompts, category) : undefined;
  if (!entry) return '';
  const prompt = (subcategory ? find(entry.subcategories, subcategory) : undefined) ?? entry.default;
  // On clothing, shoes are not what is sold: they must not draw the eye.
  const isClothing = isClothingOrShoes(category, subcategory) && !normalize(subcategory ?? '').startsWith('chaussures');
  return isClothing ? `${prompt} ${CLOTHING_FOCUS}` : prompt;
};

const CLOTHING_FOCUS = 'Keep the sharp focus on the garment. Any shoes in the shot stay plain and understated, with no visible detail.';

/** Clothing and shoes start on the `worn` style. */
export const isClothingOrShoes = (category?: string, subcategory?: string): boolean => {
  const sub = normalize(subcategory ?? '');
  // In "Mode Homme/Femme/Enfant/Bebe" everything is worn clothing or shoes, except these.
  if (/^mode (homme|femme|enfant|bebe)$/.test(normalize(category ?? ''))) {
    return sub !== '' && !/sacs|accessoires|bijoux|montres|lingerie|sous-vetements/.test(sub);
  }
  return /^(vetements|chaussures)\b/.test(sub);
};

/** Everything worn: the "Mode" categories (bags, watches and jewelry included), and clothing, shoes or watches elsewhere. */
export const isFashion = (category?: string, subcategory?: string): boolean =>
  /^mode\b/.test(normalize(category ?? '')) ||
  isClothingOrShoes(category, subcategory) ||
  /montres|bijoux/.test(normalize(subcategory ?? ''));

/** One per fashion shot, so the shots differ by angle. */
export const FASHION_ANGLES = ['Camera angle: front view.', 'Camera angle: three-quarter view.', 'Camera angle: side view.'];
