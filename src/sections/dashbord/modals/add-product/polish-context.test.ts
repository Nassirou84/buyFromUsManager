import { describe, expect, it } from 'vitest';
import { isLaptopSubcategory, variantSpecsFor } from './polish-context';

describe('isLaptopSubcategory', () => {
  it.each(['PC & Ultrabooks', 'Ordinateurs portables', 'PC portable gamer', 'Laptops', 'Chromebooks'])('%s is a laptop', (name) => {
    expect(isLaptopSubcategory(name)).toBe(true);
  });

  it.each(['Ordinateurs de bureau & Stations', 'Écrans & Moniteurs', 'Smartphones & Appareils mobiles', 'Enceintes portables', '', undefined])(
    '%s is not',
    (name) => {
      expect(isLaptopSubcategory(name)).toBe(false);
    },
  );
});

describe('variantSpecsFor', () => {
  it('splits an electronics variant title into its specs, at most 4', () => {
    expect(variantSpecsFor('16 Go RAM / 512 Go SSD / Noir', 'Ordinateur', 'PC & Ultrabooks')).toEqual(['16 Go RAM', '512 Go SSD', 'Noir']);
    expect(variantSpecsFor('256GB, Blue | Unlocked - 2024', 'Electronique', 'Smartphones & Appareils mobiles')).toEqual([
      '256GB',
      'Blue',
      'Unlocked',
      '2024',
    ]);
    expect(variantSpecsFor('A1 / B2 / C3 / D4 / E5', 'Electronique', 'Tablettes')).toHaveLength(4);
  });

  it('also covers accessories outside fashion', () => {
    expect(variantSpecsFor('20W, USB-C', 'Maison', 'Accessoires de cuisine')).toEqual(['20W', 'USB-C']);
    expect(variantSpecsFor('Taille 42', 'Mode', 'Accessoires de mode')).toEqual([]);
  });

  it('gives no specs without a number, or outside electronics', () => {
    expect(variantSpecsFor('Noir', 'Electronique', 'Accessoires')).toEqual([]);
    expect(variantSpecsFor('', 'Electronique', 'Accessoires')).toEqual([]);
    expect(variantSpecsFor('Pack de 2', 'Maison', 'Literie')).toEqual([]);
  });
});
