/**
 * Slug rules shared with the dashboard: this is a straight port of `slugify`
 * in src/lib/utils.ts. Categories auto-generate their slug with it and variant
 * slugs are built from it, so the two frontends must agree on the output.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}
