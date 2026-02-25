export enum Measurement {
    NONE = '',

    // Count/Quantity
    PIECES = 'pieces',
    UNITS = 'units',
    PAIRS = 'pairs',
    SETS = 'sets',
    DOZEN = 'dozen',

    // Length
    METERS = 'meters',
    CENTIMETERS = 'centimeters',
    MILLIMETERS = 'millimeters',
    KILOMETERS = 'kilometers',
    FEET = 'feet',
    INCHES = 'inches',
    YARDS = 'yards',

    // Area
    SQUARE_METERS = 'square_meters',
    SQUARE_CENTIMETERS = 'square_centimeters',
    SQUARE_FEET = 'square_feet',
    SQUARE_INCHES = 'square_inches',
    ACRES = 'acres',
    HECTARES = 'hectares',

    // Weight
    KILOGRAMS = 'kilograms',
    GRAMS = 'grams',
    MILLIGRAMS = 'milligrams',
    POUNDS = 'pounds',
    OUNCES = 'ounces',
    TONS = 'tons',

    // Volume
    LITERS = 'liters',
    MILLILITERS = 'milliliters',
    CUBIC_METERS = 'cubic_meters',
    CUBIC_FEET = 'cubic_feet',
    GALLONS = 'gallons',
    FLUID_OUNCES = 'fluid_ounces',
}