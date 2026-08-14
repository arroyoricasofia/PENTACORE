import { z } from 'zod'

export const StoreBannerItemSchema = z.object({
  id: z.string(),
  fileId: z.string().uuid().nullable().optional(),
  url: z.string(),
  title: z.string().optional().nullable(),
  subtitle: z.string().optional().nullable(),
  link: z.string().optional().nullable(),
  sortOrder: z.number().default(0),
})

export const BrandSettingKeyEnum = z.enum([
  'logo',
  'primary_color',
  'favicon',
  'store_banners',
  'login_banner',
  'portal_logo',
  'portal_favicon',
  'store_logo',
  'store_favicon',
  'company_name',
])

export const FaviconUploadTargetSchema = z.enum(['store', 'portal'])
export type FaviconUploadTarget = z.infer<typeof FaviconUploadTargetSchema>

export const GeneratedFaviconVariantSchema = z.object({
  fileId: z.string().optional(),
  url: z.string(),
})
export type GeneratedFaviconVariant = z.infer<typeof GeneratedFaviconVariantSchema>

export const GeneratedFaviconSetSchema = z.object({
  url: z.string(),
  fileId: z.string().optional(),
  ico: GeneratedFaviconVariantSchema.optional(),
  png16: GeneratedFaviconVariantSchema.optional(),
  png32: GeneratedFaviconVariantSchema.optional(),
  png48: GeneratedFaviconVariantSchema.optional(),
  appleTouchIcon: GeneratedFaviconVariantSchema.optional(),
  androidChrome192: GeneratedFaviconVariantSchema.optional(),
  androidChrome512: GeneratedFaviconVariantSchema.optional(),
  mstile150: GeneratedFaviconVariantSchema.optional(),
  generatedAt: z.string().optional(),
})
export type GeneratedFaviconSet = z.infer<typeof GeneratedFaviconSetSchema>

export const BrandSettingUpdateSchema = z
  .object({
    key: z.string(),
    value: z.any(),
  })
  .superRefine((data, ctx) => {
    if (data.key === 'store_banners') {
      const parsed = z
        .array(StoreBannerItemSchema)
        .max(8, 'Maximum of 8 store banners allowed')
        .safeParse(data.value)
      if (!parsed.success) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: parsed.error.message })
      }
    }
  })

export type StoreBannerItem = z.infer<typeof StoreBannerItemSchema>
export type BrandSettingUpdateRequest = z.infer<typeof BrandSettingUpdateSchema>
