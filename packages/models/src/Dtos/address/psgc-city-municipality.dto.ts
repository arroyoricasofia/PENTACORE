import {Psgc} from "./psgc.dto.js";

export interface PsgcCityMunicipality extends Psgc {
    type: string
    district: string
    zip_code: string
    region: string
    province: string
}