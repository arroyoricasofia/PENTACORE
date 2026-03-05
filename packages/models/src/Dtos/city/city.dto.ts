import type { Country } from '../country/country.dto.js'

export interface City {
    id: number
    countryId: number
    cityName: string
    country: Country | null
}
