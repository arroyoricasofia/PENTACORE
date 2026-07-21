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
