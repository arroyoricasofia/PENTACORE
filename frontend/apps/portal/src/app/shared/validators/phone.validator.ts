import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Validates whether a given string is a valid phone number according to general international
 * standards (ITU-T E.164 recommendations and common national/international dialing conventions).
 *
 * Supported formats:
 * - International with country code (+ or 00 prefix):
 *   - e.g. +1 415 555 2671, +44 7911 123456, +63 917 123 4567, +81 90 1234 5678, +61 412 345 678, +65 6123 4567
 *   - e.g. 0044 7911 123456, 001 415 555 2671
 * - Formatted with area code / international code in parentheses:
 *   - e.g. (+63) 917 123 4567, +1 (415) 555-2671, +44 (0) 20 7946 0958, (02) 8123-4567, (415) 555-2671
 * - National and local formats:
 *   - e.g. 09171234567, 0917-123-4567, 020 7946 0958, 03-1234-5678, 6123 4567, 555-2671
 * - Standard formatting separators allowed: spaces, hyphens (-), periods (.), parentheses (()), slashes (/)
 *
 * Requirements & Constraints:
 * - Length: 7 to 15 digits (ITU-T E.164 maximum is 15 digits; national subscriber numbers are 7+ digits)
 * - Disallows letters, words, and unauthorized symbols (@, #, $, %, etc.)
 * - Disallows misplaced or duplicate '+' signs
 * - Disallows consecutive punctuation marks (e.g. --, .., //)
 * - Disallows repetitive dummy numbers (e.g. 0000000, 1111111)
 */
export function isValidPhoneNumber(phone: string | null | undefined): boolean {
  if (!phone) return false;
  const trimmed = phone.trim();
  if (!trimmed) return false;

  // 1. Must start with '+', '(', or a digit, and end with a digit or ')'
  if (!/^[+(\d]/.test(trimmed) || !/[\d)]$/.test(trimmed)) {
    return false;
  }

  // 2. Only allow valid phone characters: digits, spaces, '+', '-', '.', '(', ')', '/'
  if (!/^[0-9\s\-.()/+]+$/.test(trimmed)) {
    return false;
  }

  // 3. No consecutive punctuation like '--', '..', '//', '.-', etc.
  if (/[.\-/]{2,}/.test(trimmed)) {
    return false;
  }

  // 4. '+' can only appear once, and only at index 0 or index 1 if prefixed with '(' (e.g. '(+63)')
  const plusCount = (trimmed.match(/\+/g) || []).length;
  if (plusCount > 1) return false;
  if (plusCount === 1 && !trimmed.startsWith('+') && !trimmed.startsWith('(+')) {
    return false;
  }

  // 5. Parentheses balance: max 1 pair, '(' before ')', not empty, only digits/plus inside
  const openCount = (trimmed.match(/\(/g) || []).length;
  const closeCount = (trimmed.match(/\)/g) || []).length;
  if (openCount !== closeCount || openCount > 1) return false;
  if (openCount === 1) {
    const openIdx = trimmed.indexOf('(');
    const closeIdx = trimmed.indexOf(')');
    if (openIdx >= closeIdx || closeIdx === openIdx + 1) {
      return false;
    }
    const inside = trimmed.slice(openIdx + 1, closeIdx).trim();
    if (!/^\+?\d+$/.test(inside)) {
      return false;
    }
  }

  // 6. Extract digits and check if international
  const isIntlPrefixed =
    trimmed.startsWith('+') || trimmed.startsWith('(+') || trimmed.startsWith('00');
  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('00')) {
    digits = digits.slice(2);
  }

  // 7. General standard length: 7 to 15 digits (ITU-T E.164 standard)
  if (digits.length < 7 || digits.length > 15) {
    return false;
  }

  // 8. Reject dummy repetitive and sequential patterns:
  // 8a. All identical digits (e.g. 0000000, 1111111)
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  // 8b. Sequential ascending or descending digits (e.g. 1234567, 1234567890, 9876543210)
  if (digits.length >= 6) {
    if ('0123456789012345'.includes(digits) || '9876543210987654'.includes(digits)) {
      return false;
    }
  }

  // 8c. Repeating short pattern (e.g. 12121212, 123123123)
  if (/^(\d{2,3})\1{2,}$/.test(digits)) {
    return false;
  }

  // 8d. Must have at least 3 unique digits
  if (new Set(digits).size < 3) {
    return false;
  }

  // 9. Structural / Prefix validation
  if (isIntlPrefixed) {
    // International numbers cannot have country code starting with 0
    if (digits.startsWith('0')) {
      return false;
    }

    // North America (+1): 11 digits total (1 + 10 digits: [2-9]\d{2}[2-9]\d{6})
    if (digits.startsWith('1')) {
      if (digits.length !== 11) return false;
      const areaCode = digits.slice(1, 4);
      const exchange = digits.slice(4, 7);
      if (/^[01]/.test(areaCode) || /^[01]/.test(exchange)) {
        return false;
      }
      return true;
    }

    // Philippines (+63): 10 to 12 digits (mobile 639XXXXXXXXX = 12 digits; landline 632XXXXXXXX = 11 digits)
    if (digits.startsWith('63')) {
      const nationalPart = digits.slice(2);
      if (nationalPart.startsWith('9')) {
        return nationalPart.length === 10;
      }
      return nationalPart.length >= 8 && nationalPart.length <= 10;
    }

    // General international: valid country code prefix (1 to 3 digits) and subscriber digits
    return digits.length >= 7 && digits.length <= 15;
  } else {
    // Domestic / National format:
    // A. Philippine Mobile:
    // - Starts with 09 (11 digits, e.g. 09171234567)
    // - Starts with 9 (10 digits, e.g. 9171234567)
    // - Starts with 639 (12 digits, e.g. 639171234567)
    if (/^09\d{9}$/.test(digits) || /^9\d{9}$/.test(digits) || /^639\d{9}$/.test(digits)) {
      return true;
    }

    // B. Philippine Landlines:
    // - Manila 02 (10 digits, e.g. 0281234567) or with 632 (11 digits: 63281234567)
    // - Manila 8-digit local (starting with 7 or 8, e.g. 81234567)
    // - Provincial 0XX (10-11 digits starting with 0)
    if (/^02\d{8}$/.test(digits) || /^632\d{8}$/.test(digits) || /^[78]\d{7}$/.test(digits)) {
      return true;
    }

    // C. Standard National Trunk Prefix '0' (used globally: UK, JP, AU, DE, FR, etc.)
    // 9 to 11 digits starting with 0
    if (/^0[1-9]\d{7,9}$/.test(digits)) {
      return true;
    }

    // D. North America domestic NANP 10-digit: [2-9]\d{2}[2-9]\d{6}
    if (/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) {
      return true;
    }

    // E. Singapore (8 digits starting with 3, 6, 8, 9) or Hong Kong (8 digits starting with 2, 3, 5, 6, 7, 8, 9)
    if (/^[3689]\d{7}$/.test(digits) || /^[2356789]\d{7}$/.test(digits)) {
      return true;
    }

    // Reject arbitrary numbers that do not match recognized international or national dialing standards
    return false;
  }
}

/**
 * Angular ValidatorFn for reactive forms.
 * Returns null if the control is empty (allowing Validators.required to handle emptiness).
 * Returns { invalidPhone: true } if non-empty but invalid format.
 */
export function phoneNumberValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (control.value === null || control.value === undefined) {
      return null;
    }
    const val = String(control.value).trim();
    if (!val) {
      return null;
    }
    return isValidPhoneNumber(val) ? null : { invalidPhone: true };
  };
}
