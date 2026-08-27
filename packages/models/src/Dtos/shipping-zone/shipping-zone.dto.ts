import type { PsgcCityMunicipality } from '../address/psgc-city-municipality.dto.js'
import type { Meta } from '../shared/meta.dto.js'
import type { ItemClass } from '../../enums/item_class.js'

export interface ShippingRateDto {
  id: number
  warehouseId: string
  zoneId: number
  cost: number
  itemClass: ItemClass
  warehouse?: { id: string; name: string }
}

export interface ZoneCityDto {
  id: number
  zoneId: number
  cityCode: string
  city?: Pick<PsgcCityMunicipality, 'code' | 'name' | 'type' | 'provinceCode' | 'province'>
}

export interface ShippingZoneDto {
  id: number
  name: string
  isActive: boolean
  isDefault: boolean
  citiesCount?: number
  cities?: PsgcCityMunicipality[]
  rates?: ShippingRateDto[]
}

export interface ShippingZoneIndexResponse {
  data: ShippingZoneDto[]
  meta: Meta
}

export interface ShippingFeeCalculationResult {
  cost: number
  zoneId: number
  zoneName: string
  isDefaultFallback: boolean
  warehouseId: string
  itemClass: ItemClass
  hasHeavyItem: boolean
  variationIds: number[]
}

export interface AssignedCityZoneDto {
  cityCode: string
  zoneId: number
  zoneName: string
  isActive: boolean
}
