import {Measurement} from "./measurement.js";

export const MeasurementAbbreviations: Record<string, string> = {
    [Measurement.NONE]: '',
    [Measurement.METERS]: 'm',
    [Measurement.CENTIMETERS]: 'cm',
    [Measurement.MILLIMETERS]: 'mm',
    [Measurement.FEET]: 'ft',
    [Measurement.INCHES]: 'in',
    [Measurement.KILOGRAMS]: 'kg',
    [Measurement.GRAMS]: 'g',
    [Measurement.MILLIGRAMS]: 'mg',
    [Measurement.POUNDS]: 'lb',
    [Measurement.OUNCES]: 'oz',
    [Measurement.TONS]: 't',
    [Measurement.LITERS]: 'L',
    [Measurement.MILLILITERS]: 'mL',
    [Measurement.GALLONS]: 'gal',
    [Measurement.FLUID_OUNCES]: 'fl oz',
};