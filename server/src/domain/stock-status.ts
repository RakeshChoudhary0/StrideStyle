/**
 * The one definition of "low" and "out" stock. The product list filters and
 * (later) inventory endpoints all read these, so a threshold change can never
 * make two screens disagree.
 */
export type StockStatus = 'in_stock' | 'low' | 'out';

/** low = 0 < stock <= settings.lowStockThreshold */
export function isLowStock(stock: number, threshold: number): boolean {
  return stock > 0 && stock <= threshold;
}

/** out = stock = 0 */
export function isOutOfStock(stock: number): boolean {
  return stock === 0;
}

export function stockStatusOf(stock: number, threshold: number): StockStatus {
  if (isOutOfStock(stock)) {
    return 'out';
  }
  if (isLowStock(stock, threshold)) {
    return 'low';
  }
  return 'in_stock';
}
