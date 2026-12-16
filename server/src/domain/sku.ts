/**
 * `{PARENTSLUG first 6}-{COLOR first 3}-{SIZE}`, uppercased and stripped of
 * punctuation, with -2/-3/... appended on collision. Shared by the seed and
 * the product service so runtime rows use exactly the seed's scheme.
 *
 * The colour part comes from `colorName`, not the stored `color` column: that
 * column holds a hex swatch ("#141416"), which would produce an unreadable SKU.
 */
export function buildSku(
  parentSlug: string,
  colorName: string,
  size: string,
  used: Set<string>,
): string {
  const parent = alphanumeric(parentSlug).slice(0, 6);
  const color = alphanumeric(colorName).slice(0, 3);
  const base = `${parent}-${color}-${alphanumeric(size)}`;

  let sku = base;
  let suffix = 2;
  while (used.has(sku)) {
    sku = `${base}-${suffix}`;
    suffix += 1;
  }

  used.add(sku);
  return sku;
}

function alphanumeric(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}
