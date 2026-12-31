export const BRANDS = ["MunkAndMurphy", "CheatXCode"] as const;
export type Brand = (typeof BRANDS)[number];

export const CATEGORY_STATUSES = ["active", "inactive"] as const;
export const PRODUCT_STATUSES = ["published", "draft", "archived"] as const;
export const GENDERS = ["mens", "womens", "unisex"] as const;
export const APPAREL_TYPES = ["Topwear", "Bottomwear", "Footwear", "Accessories"] as const;
export const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;
