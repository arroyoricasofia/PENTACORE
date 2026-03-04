import type { Country } from '../country/country.dto.js'
import type { City } from '../city/city.dto.js'
import type { Province } from '../province/province.dto.js'

export interface Address {
    id: number
    addressLine: string
    countryId: number
    cityId: number
    provinceId: number
    createdAt: string | null
    country: Country | null
    city: City | null
    province: Province | null
}
