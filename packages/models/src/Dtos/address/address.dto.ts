import type { Country } from '../country/country.dto.js'
import { User } from '../user/user.dto.js'

export interface Address {
  id: string
  userId: string | null
  countryId: number
  addressLine: string
  cityMunicipality: string
  cityMunicipalityCode: string | null
  province: string | null
  provinceCode: string | null
  barangay: string | null
  barangayCode: string | null
  street: string | null
  postalCode: string | null
  user: User | null
  country: Country | null
}
