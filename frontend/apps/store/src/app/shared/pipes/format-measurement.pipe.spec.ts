import { FormatMeasurementPipe } from './format-measurement.pipe';

describe('FormatMeasurementPipe', () => {
  let pipe: FormatMeasurementPipe;

  beforeEach(() => {
    pipe = new FormatMeasurementPipe();
  });

  it('should create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('should return ea if unit is null or empty', () => {
    expect(pipe.transform(null)).toBe('ea');
    expect(pipe.transform(undefined)).toBe('ea');
    expect(pipe.transform('')).toBe('ea');
  });

  it('should singularize units when increment/qty is 1', () => {
    expect(pipe.transform('pieces', 1)).toBe('piece');
    expect(pipe.transform('meters', 1)).toBe('meter');
    expect(pipe.transform('feet', 1)).toBe('foot');
    expect(pipe.transform('inches', 1)).toBe('inch');
    expect(pipe.transform('fluid_ounces', 1)).toBe('fluid ounce');
  });

  it('should format with increment number when showNumber is true (default)', () => {
    expect(pipe.transform('pieces', 5)).toBe('5 pieces');
    expect(pipe.transform('meters', 2)).toBe('2 meters');
  });

  it('should format without number when showNumber is false', () => {
    expect(pipe.transform('pieces', 1, false)).toBe('piece');
    expect(pipe.transform('pieces', 5, false)).toBe('pieces');
    expect(pipe.transform('meters', 1, false)).toBe('meter');
    expect(pipe.transform('meters', 3, false)).toBe('meters');
    expect(pipe.transform('feet', 1, false)).toBe('foot');
    expect(pipe.transform('feet', 10, false)).toBe('feet');
  });
});
