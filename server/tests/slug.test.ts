import { describe, expect, it } from 'vitest';
import { slugify } from '../src/lib/slug.js';

/**
 * Expected values are lifted from the dashboard's slugify (src/lib/utils.ts).
 * If this port drifts, category slugs and variant slugs stop matching what the
 * dashboard generates from the same name.
 */
describe('slugify', () => {
  it('lowercases, trims and joins words with single hyphens', () => {
    expect(slugify('  Heavyweight Oversized Hoodie  ')).toBe(
      'heavyweight-oversized-hoodie',
    );
  });

  it('drops punctuation and collapses whitespace/hyphens', () => {
    expect(slugify('Hoodies & Sweatshirts')).toBe('hoodies-sweatshirts');
    expect(slugify("Men's  /  Tees")).toBe('mens-tees');
    expect(slugify('Cargo -- Pants')).toBe('cargo-pants');
  });

  it('keeps digits', () => {
    expect(slugify('240 GSM Tee 2.0')).toBe('240-gsm-tee-20');
  });

  it('returns an empty string when nothing slug-worthy remains', () => {
    expect(slugify('!!!')).toBe('');
  });
});
