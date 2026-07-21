import { z } from 'zod'

export const BrandSettingUpdateSchema = z.object({
  key: z.string(),
  value: z.any(),
})

export type BrandSettingUpdateRequest = z.infer<typeof BrandSettingUpdateSchema>
