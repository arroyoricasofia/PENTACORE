import type { Country } from '../country/country.dto.js'
import {User} from "../user/user.dto.js";

export interface Address {
    id: number
    userId: string | null,
    countryId: number,
    cityMunicipality: string,
    province: string,
    street: string | null,
    floorUnitNo: string | null,
    user: User | null
    country: Country | null
}
