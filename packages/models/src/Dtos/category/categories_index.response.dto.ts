import {SubCategoryIndexResponse} from "../sub-category/sub-category_index.response.dto.js";

export interface CategoriesIndexResponse {
  id: number
  name: string
  slug: string
  children?: SubCategoryIndexResponse[]
}