export const GENERATED_ASSETS = {
  loginHero: "/src/assets/images/login_brand_hero_1796915856530.jpg",
  hoodie: "/src/assets/images/product_oversized_hoodie_1796915854382.jpg",
  tee: "/src/assets/images/product_droptail_tee_1796915855518.jpg",
  cargo: "/src/assets/images/product_cargo_joggers_1796915855198.jpg",
  jacket: "/src/assets/images/product_varsity_jacket_1796915856700.jpg",
  overshirt: "/src/assets/images/product_oxford_overshirt_1796915857519.jpg",
};

/**
 * Generates a crisp studio-styled SVG garment card data URI for secondary product
 * angles or color variants, ensuring zero external network dependencies.
 */
export function createGarmentSwatchImage(
  label: string,
  hex: string,
  silhouette: "hoodie" | "tee" | "pants" | "jacket" | "shirt"
): string {
  const isLight = isLightHex(hex);
  const stroke = isLight ? "#27272A" : "#E4E4E7";
  const accentText = isLight ? "#18181B" : "#F4F4F5";
  const bg = "#F4F3EF";

  let path = "";
  if (silhouette === "hoodie") {
    path = `M145 95 C145 72 175 62 200 62 C225 62 255 72 255 95 L305 118 L332 230 L295 240 L278 165 L278 320 L122 320 L122 165 L105 240 L68 230 L95 118 Z`;
  } else if (silhouette === "tee") {
    path = `M155 88 C172 104 228 104 245 88 L322 122 L302 184 L268 172 L268 318 L132 318 L132 172 L98 184 L78 122 Z`;
  } else if (silhouette === "pants") {
    path = `M130 78 L270 78 L286 322 L222 322 L200 178 L178 322 L114 322 Z`;
  } else if (silhouette === "jacket") {
    path = `M150 82 L250 82 L318 118 L334 238 L294 246 L276 162 L276 318 L124 318 L124 162 L106 246 L66 238 L82 118 Z`;
  } else {
    path = `M156 80 L200 98 L244 80 L316 116 L328 242 L292 248 L274 164 L274 318 L126 318 L126 164 L108 248 L72 242 L84 116 Z`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <rect width="400" height="400" fill="${bg}"/>
    <rect x="20" y="20" width="360" height="360" rx="12" fill="#ECEAE4"/>
    <path d="${path}" fill="${hex}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="332" cy="64" r="14" fill="${hex}" stroke="${stroke}" stroke-width="2"/>
    <rect x="38" y="336" width="160" height="24" rx="4" fill="${hex}" opacity="0.9"/>
    <text x="48" y="352" font-family="sans-serif" font-size="11" font-weight="600" fill="${accentText}">${label}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68;
}
