import type { City } from '../city/city.dto.js'

export interface Province {
    id: number
    cityId: number
    provinceName: string
    postalCode: string
    city: City | null
}
