import { describe, expect, it } from 'vitest';
import { asinFromAmazonUrl } from './amazon-asin';

describe('asinFromAmazonUrl', () => {
  it.each([
    ['https://www.amazon.com/Apple-AirPods-Pro/dp/B0D1XD1ZV3/ref=sr_1_1?keywords=airpods', 'B0D1XD1ZV3'],
    ['https://www.amazon.fr/dp/b0d1xd1zv3', 'B0D1XD1ZV3'],
    ['https://amazon.co.uk/gp/product/B07XJ8C8F5?th=1', 'B07XJ8C8F5'],
    ['https://www.amazon.com/gp/aw/d/B07XJ8C8F5', 'B07XJ8C8F5'],
    ['https://www.amazon.de/exec/obidos/ASIN/0306406152/', '0306406152'],
    ['https://www.amazon.com/some/page?asin=B07XJ8C8F5', 'B07XJ8C8F5'],
    ['  https://www.amazon.com/dp/B0D1XD1ZV3#reviews  ', 'B0D1XD1ZV3'],
  ])('reads the ASIN from %s', (link, asin) => {
    expect(asinFromAmazonUrl(link)).toBe(asin);
  });

  it.each([
    [''],
    [null],
    ['not a link'],
    ['https://www.ebay.com/itm/B0D1XD1ZV3'],
    ['https://notamazon.com/dp/B0D1XD1ZV3'],
    ['https://a.co/d/abc1234'],
    ['https://www.amazon.com/s?k=airpods'],
    ['https://www.amazon.com/dp/B0D1XD1ZV3X'],
  ])('finds none in %s', (link) => {
    expect(asinFromAmazonUrl(link)).toBe('');
  });
});
