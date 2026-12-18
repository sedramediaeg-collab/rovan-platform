import { z } from 'zod'
import { Fils, Pagination, Slug } from '../common/schemas'

export const PRODUCT_SORTS = ['featured', 'price_asc', 'price_desc', 'newest', 'best_selling'] as const

/** GET /api/store/products */
export const ListProductsQuery = Pagination.extend({
  type: Slug.optional(),
  concern: Slug.optional(),
  line: Slug.optional(),
  brand: Slug.optional(),
  minPrice: z.coerce.number().pipe(Fils).optional(),
  maxPrice: z.coerce.number().pipe(Fils).optional(),
  sort: z.enum(PRODUCT_SORTS).default('featured'),
}).refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
  message: 'minPrice must not exceed maxPrice',
  path: ['minPrice'],
})
export type ListProductsQuery = z.infer<typeof ListProductsQuery>

/** GET /api/store/search */
export const SearchQuery = z.strictObject({ q: z.string().trim().min(2).max(80) })

export const AVAILABILITY = ['in_stock', 'low', 'out'] as const
export const Availability = z.enum(AVAILABILITY)
