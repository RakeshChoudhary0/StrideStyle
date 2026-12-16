import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { isUniqueViolation } from '../db/errors.js';
import { liveProductFilter } from '../db/live.js';
import { categories, products } from '../db/schema/index.js';
import type { AppDatabase, AppTransaction } from '../db/types.js';
import { AppError } from '../lib/errors.js';
import { newId } from '../lib/ids.js';
import { slugify } from '../lib/slug.js';
import {
  toCategoryDto,
  toCategoryWithCountDto,
  type CategoryDto,
  type CategoryWithCountDto,
} from './catalog.serializers.js';

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  // Empty/omitted means "derive it from the name".
  slug: z.string().trim().max(120).optional(),
  description: z.string().max(2000).default(''),
  image: z.string().max(2000).default(''),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

function categoryNotFound(): AppError {
  return new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
}

function slugTaken(slug: string): AppError {
  return new AppError(409, 'SLUG_TAKEN', `Slug "${slug}" is already in use.`);
}

function invalidSlug(): AppError {
  return new AppError(400, 'INVALID_SLUG', 'A slug could not be generated from that name.');
}

function categoryInUse(name: string, productCount: number): AppError {
  return new AppError(
    409,
    'CATEGORY_IN_USE',
    `"${name}" is used by ${productCount} product${productCount === 1 ? '' : 's'} and cannot be deleted.`,
    { productCount },
  );
}

function resolveSlug(name: string, requested?: string): string {
  const slug = (requested ?? '').trim() || slugify(name);
  if (!slug) {
    throw invalidSlug();
  }
  return slug;
}

async function assertSlugAvailable(
  tx: AppTransaction,
  slug: string,
  excludeId?: string,
): Promise<void> {
  const [taken] = await tx
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.slug, slug), excludeId ? ne(categories.id, excludeId) : undefined));

  if (taken) {
    throw slugTaken(slug);
  }
}

async function countLiveProducts(tx: AppTransaction, slug: string): Promise<number> {
  const [row] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(products)
    .where(and(eq(products.categorySlug, slug), liveProductFilter()));

  return row?.count ?? 0;
}

/** GET /categories: product counts exclude soft-deleted products. */
export async function listCategories(db: AppDatabase): Promise<CategoryWithCountDto[]> {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      image: categories.image,
      status: categories.status,
      createdAt: categories.createdAt,
      productCount: sql<number>`count(${products.id})::int`,
    })
    .from(categories)
    .leftJoin(
      products,
      and(eq(products.categorySlug, categories.slug), liveProductFilter()),
    )
    .groupBy(
      categories.id,
      categories.name,
      categories.slug,
      categories.description,
      categories.image,
      categories.status,
      categories.createdAt,
    )
    .orderBy(asc(categories.createdAt), asc(categories.id));

  return rows.map((row) => toCategoryWithCountDto(row, row.productCount));
}

export async function createCategory(
  db: AppDatabase,
  input: CategoryCreateInput,
): Promise<CategoryDto> {
  const slug = resolveSlug(input.name, input.slug);

  try {
    return await db.transaction(async (tx) => {
      await assertSlugAvailable(tx, slug);

      const [row] = await tx
        .insert(categories)
        .values({
          id: newId(),
          name: input.name,
          slug,
          description: input.description,
          image: input.image,
          status: input.status,
        })
        .returning();

      return toCategoryDto(row!);
    });
  } catch (error) {
    // Two creates can pass the pre-check together; the unique index decides.
    if (isUniqueViolation(error)) {
      throw slugTaken(slug);
    }
    throw error;
  }
}

export async function updateCategory(
  db: AppDatabase,
  id: string,
  input: CategoryUpdateInput,
): Promise<CategoryDto> {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(categories)
        .where(eq(categories.id, id))
        .for('update');

      if (!existing) {
        throw categoryNotFound();
      }

      const nextSlug =
        input.slug === undefined
          ? existing.slug
          : resolveSlug(input.name ?? existing.name, input.slug);

      if (nextSlug !== existing.slug) {
        await assertSlugAvailable(tx, nextSlug, existing.id);
      }

      // products.category_slug is ON UPDATE CASCADE, so renaming the category
      // re-points every product (live and soft-deleted) in this transaction.
      const [updated] = await tx
        .update(categories)
        .set({
          name: input.name ?? existing.name,
          slug: nextSlug,
          description: input.description ?? existing.description,
          image: input.image ?? existing.image,
          status: input.status ?? existing.status,
          updatedAt: new Date(),
        })
        .where(eq(categories.id, id))
        .returning();

      return toCategoryDto(updated!);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw slugTaken(input.slug ?? '');
    }
    throw error;
  }
}

export async function deleteCategory(db: AppDatabase, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .for('update');

    if (!existing) {
      throw categoryNotFound();
    }

    const liveCount = await countLiveProducts(tx, existing.slug);
    if (liveCount > 0) {
      throw categoryInUse(existing.name, liveCount);
    }

    // Soft-deleted products still hold the FK to this slug. They are invisible
    // to every read, so re-point them at another category rather than blocking
    // a delete the API promises will work once no live product uses it.
    const [replacement] = await tx
      .select({ slug: categories.slug })
      .from(categories)
      .where(ne(categories.id, id))
      .orderBy(asc(categories.createdAt), asc(categories.id))
      .limit(1);

    if (replacement) {
      await tx
        .update(products)
        .set({ categorySlug: replacement.slug, updatedAt: new Date() })
        .where(eq(products.categorySlug, existing.slug));
    } else {
      const [references] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(products)
        .where(eq(products.categorySlug, existing.slug));

      if ((references?.count ?? 0) > 0) {
        throw categoryInUse(existing.name, 0);
      }
    }

    await tx.delete(categories).where(eq(categories.id, id));
  });
}
