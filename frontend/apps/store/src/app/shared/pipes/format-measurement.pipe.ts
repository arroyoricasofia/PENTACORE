import { Pipe, PipeTransform } from '@angular/core';

export type MeasurementInput =
  | string
  | { name?: string; pluralName?: string; abbreviation?: string }
  | null
  | undefined;

@Pipe({
  name: 'formatMeasurement',
  standalone: true,
})
export class FormatMeasurementPipe implements PipeTransform {
  transform(
    unit: MeasurementInput,
    increment: number | string | null | undefined = 1,
    showNumber = true
  ): string {
    const rawUnit =
      typeof unit === 'string'
        ? unit
        : unit?.pluralName || unit?.name || unit?.abbreviation || '';

    if (!rawUnit || typeof rawUnit !== 'string') {
      return showNumber && Number(increment) > 1 ? `${Number(increment) || 1} ea` : 'ea';
    }

    // Trim whitespace and replace underscores with spaces
    const cleanUnit = rawUnit.trim().replace(/_/g, ' ');
    if (!cleanUnit) {
      return showNumber && Number(increment) > 1 ? `${Number(increment) || 1} ea` : 'ea';
    }

    // Coerce increment to a number, defaulting to 1
    const inc = Number(increment) || 1;

    let result: string;
    if (inc > 1) {
      result = showNumber ? `${inc} ${cleanUnit}` : cleanUnit;
    } else {
      result = this.singularize(cleanUnit);
    }
    return result;
  }

  private singularize(unit: string): string {
    const u = unit.trim().toLowerCase();

    // Irregular plurals
    if (u === 'feet') return 'foot';
    if (u === 'inches') return 'inch';
    if (u === 'fluid ounces') return 'fluid ounce';

    // Regular plural ending with "s"
    if (u.endsWith('s')) {
      return unit.trim().substring(0, unit.trim().length - 1);
    }

    return unit;
  }
}
