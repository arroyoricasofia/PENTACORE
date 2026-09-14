import { FormControl } from '@angular/forms';
import { isValidPhoneNumber, phoneNumberValidator } from './phone.validator';

describe('phone.validator', () => {
  describe('isValidPhoneNumber', () => {
    it('should validate Philippine mobile and landline numbers in various formats', () => {
      expect(isValidPhoneNumber('09171234567')).toBe(true);
      expect(isValidPhoneNumber('09998765432')).toBe(true);
      expect(isValidPhoneNumber('09123456789')).toBe(true);
      expect(isValidPhoneNumber('0917 123 4567')).toBe(true);
      expect(isValidPhoneNumber('0917-123-4567')).toBe(true);
      expect(isValidPhoneNumber('0917.123.4567')).toBe(true);
      expect(isValidPhoneNumber('0917 123-4567')).toBe(true);
      expect(isValidPhoneNumber('+639171234567')).toBe(true);
      expect(isValidPhoneNumber('+63 917 123 4567')).toBe(true);
      expect(isValidPhoneNumber('+63-917-123-4567')).toBe(true);
      expect(isValidPhoneNumber('(+63) 917 123 4567')).toBe(true);
      expect(isValidPhoneNumber('639171234567')).toBe(true);
      expect(isValidPhoneNumber('9171234567')).toBe(true);
      expect(isValidPhoneNumber('0281234567')).toBe(true);
      expect(isValidPhoneNumber('(02) 8123-4567')).toBe(true);
      expect(isValidPhoneNumber('+63281234567')).toBe(true);
      expect(isValidPhoneNumber('+63 2 8123 4567')).toBe(true);
    });

    it('should validate North American (US / Canada) phone numbers', () => {
      expect(isValidPhoneNumber('+1 415 555 2671')).toBe(true);
      expect(isValidPhoneNumber('+1 (415) 555-2671')).toBe(true);
      expect(isValidPhoneNumber('(415) 555-2671')).toBe(true);
      expect(isValidPhoneNumber('415-555-2671')).toBe(true);
      expect(isValidPhoneNumber('415.555.2671')).toBe(true);
      expect(isValidPhoneNumber('+1 212 555 0199')).toBe(true);
    });

    it('should validate United Kingdom phone numbers', () => {
      expect(isValidPhoneNumber('+44 7911 123456')).toBe(true);
      expect(isValidPhoneNumber('020 7946 0958')).toBe(true);
      expect(isValidPhoneNumber('+44 (0) 20 7946 0958')).toBe(true);
    });

    it('should validate Japan, Australia, Singapore, and Germany phone numbers', () => {
      expect(isValidPhoneNumber('+81-90-1790-1347')).toBe(true);
      expect(isValidPhoneNumber('090-1790-1347')).toBe(true);
      expect(isValidPhoneNumber('03-1234-5678')).toBe(true);
      expect(isValidPhoneNumber('+61 412 345 678')).toBe(true);
      expect(isValidPhoneNumber('02 9876 5432')).toBe(true);
      expect(isValidPhoneNumber('+65 6123 4567')).toBe(true);
      expect(isValidPhoneNumber('6123 4567')).toBe(true);
      expect(isValidPhoneNumber('+49 30 1234567')).toBe(true);
      expect(isValidPhoneNumber('030 1234567')).toBe(true);
    });

    it('should validate international numbers using 00 exit code', () => {
      expect(isValidPhoneNumber('0044 7911 123456')).toBe(true);
      expect(isValidPhoneNumber('001 415 555 2671')).toBe(true);
    });

    it('should validate phone numbers using slashes as separator', () => {
      expect(isValidPhoneNumber('0917/123-4567')).toBe(true);
    });

    it('should reject empty or null inputs', () => {
      expect(isValidPhoneNumber('')).toBe(false);
      expect(isValidPhoneNumber('   ')).toBe(false);
      expect(isValidPhoneNumber(null)).toBe(false);
      expect(isValidPhoneNumber(undefined)).toBe(false);
    });

    it('should reject numbers with letters or special characters', () => {
      expect(isValidPhoneNumber('0917123ABCD')).toBe(false);
      expect(isValidPhoneNumber('phone12345')).toBe(false);
      expect(isValidPhoneNumber('0917@123456')).toBe(false);
      expect(isValidPhoneNumber('+1#555-1234')).toBe(false);
    });

    it('should reject numbers that are too short (< 7 digits) or too long (> 15 digits)', () => {
      expect(isValidPhoneNumber('123')).toBe(false);
      expect(isValidPhoneNumber('0917')).toBe(false);
      expect(isValidPhoneNumber('12345')).toBe(false);
      expect(isValidPhoneNumber('123456')).toBe(false);
      expect(isValidPhoneNumber('091712345678901234')).toBe(false);
    });

    it('should reject numbers where all digits are identical (dummy numbers)', () => {
      expect(isValidPhoneNumber('00000000000')).toBe(false);
      expect(isValidPhoneNumber('11111111111')).toBe(false);
      expect(isValidPhoneNumber('9999999999')).toBe(false);
    });

    it('should reject sequential ascending and descending dummy numbers', () => {
      expect(isValidPhoneNumber('1234567')).toBe(false);
      expect(isValidPhoneNumber('12345678')).toBe(false);
      expect(isValidPhoneNumber('123456789')).toBe(false);
      expect(isValidPhoneNumber('1234567890')).toBe(false);
      expect(isValidPhoneNumber('0123456789')).toBe(false);
      expect(isValidPhoneNumber('9876543210')).toBe(false);
      expect(isValidPhoneNumber('987654321')).toBe(false);
    });

    it('should reject repetitive patterns or numbers with low entropy', () => {
      expect(isValidPhoneNumber('12121212')).toBe(false);
      expect(isValidPhoneNumber('123123123')).toBe(false);
      expect(isValidPhoneNumber('1111112')).toBe(false);
    });

    it('should reject arbitrary numbers that do not conform to recognized national or international standards', () => {
      expect(isValidPhoneNumber('111222333')).toBe(false);
      expect(isValidPhoneNumber('5551234')).toBe(false);
      expect(isValidPhoneNumber('+1 123 456 7890')).toBe(false);
    });

    it('should reject misplaced or duplicate plus signs', () => {
      expect(isValidPhoneNumber('+')).toBe(false);
      expect(isValidPhoneNumber('0917+1234567')).toBe(false);
      expect(isValidPhoneNumber('++639171234567')).toBe(false);
      expect(isValidPhoneNumber('+123+4567890')).toBe(false);
    });

    it('should reject numbers starting or ending with punctuation or having consecutive punctuation', () => {
      expect(isValidPhoneNumber('-1234567')).toBe(false);
      expect(isValidPhoneNumber('1234567-')).toBe(false);
      expect(isValidPhoneNumber('.1234567')).toBe(false);
      expect(isValidPhoneNumber('1234567.')).toBe(false);
      expect(isValidPhoneNumber('123--456-7890')).toBe(false);
      expect(isValidPhoneNumber('123..456..7890')).toBe(false);
    });

    it('should reject invalid parentheses', () => {
      expect(isValidPhoneNumber('() 1234567')).toBe(false);
      expect(isValidPhoneNumber(')02( 8123-4567')).toBe(false);
      expect(isValidPhoneNumber('(02 8123-4567')).toBe(false);
      expect(isValidPhoneNumber('((02)) 8123-4567')).toBe(false);
    });
  });

  describe('phoneNumberValidator', () => {
    const validator = phoneNumberValidator();

    it('should return null for empty values to allow Validators.required to handle requiredness', () => {
      expect(validator(new FormControl(''))).toBeNull();
      expect(validator(new FormControl('   '))).toBeNull();
      expect(validator(new FormControl(null))).toBeNull();
      expect(validator(new FormControl(undefined))).toBeNull();
    });

    it('should return null for valid phone numbers across countries', () => {
      expect(validator(new FormControl('09171234567'))).toBeNull();
      expect(validator(new FormControl('+639171234567'))).toBeNull();
      expect(validator(new FormControl('+1 (415) 555-2671'))).toBeNull();
      expect(validator(new FormControl('+44 7911 123456'))).toBeNull();
      expect(validator(new FormControl('(02) 8123-4567'))).toBeNull();
    });

    it('should return { invalidPhone: true } for invalid phone numbers', () => {
      expect(validator(new FormControl('12345'))).toEqual({ invalidPhone: true });
      expect(validator(new FormControl('0917123ABCD'))).toEqual({ invalidPhone: true });
      expect(validator(new FormControl('00000000000'))).toEqual({ invalidPhone: true });
      expect(validator(new FormControl('++639171234567'))).toEqual({ invalidPhone: true });
    });
  });
});
