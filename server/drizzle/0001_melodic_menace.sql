ALTER TABLE "product_variants" DROP CONSTRAINT "product_variants_slug_unique";--> statement-breakpoint
ALTER TABLE "products" DROP CONSTRAINT "products_parent_slug_unique";--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "product_variants_slug_live_key" ON "product_variants" USING btree ("slug") WHERE "product_variants"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "products_parent_slug_live_key" ON "products" USING btree ("parent_slug") WHERE "products"."deleted_at" is null;