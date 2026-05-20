import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'formatMeasurement',
  standalone: true,
})
export class FormatMeasurementPipe implements PipeTransform {
  transform(unit: string | null | undefined, increment: number | string | null | undefined = 1): string {
    console.log('[FormatMeasurementPipe] input:', { unit, increment });
    if (!unit) return 'ea';

    // Trim whitespace and replace underscores with spaces
    const cleanUnit = unit.trim().replace(/_/g, ' ');

    // Coerce increment to a number, defaulting to 1
    const inc = Number(increment) || 1;

    let result: string;
    if (inc > 1) {
      result = `${inc} ${cleanUnit}`;
    } else {
      result = this.singularize(cleanUnit);
    }
    console.log('[FormatMeasurementPipe] output:', result);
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
