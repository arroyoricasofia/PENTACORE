export interface CategoriesIndexResponse {
  id: number
  name: string
  slug: string
  parentId: number | null
  children?: CategoriesIndexResponse[]
}