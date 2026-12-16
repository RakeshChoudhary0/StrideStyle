import { isNull, type SQL } from 'drizzle-orm';
import { products, productVariants } from './schema/index.js';

/**
 * The only definition of a "live" row. Soft-deleted products and variants
 * exist purely to keep order history referable; every read of products,
 * variants, stock and category counts must exclude them. Keep those filters
 * here so no query can quietly forget one half of the rule.
 */
export function liveProductFilter(): SQL {
  return isNull(products.deletedAt);
}

export function liveVariantFilter(): SQL {
  return isNull(productVariants.deletedAt);
}
