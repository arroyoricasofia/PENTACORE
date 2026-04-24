import {Psgc} from "./psgc.dto.js";

export interface PsgcCityMunicipality extends Psgc {
    type: string;
    provinceCode?: string | null;
    province?: string | null;
}