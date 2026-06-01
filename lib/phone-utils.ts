/**
 * Phone number utilities using libphonenumber-js (country codes, validation, format).
 */

import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  isValidPhoneNumber,
  type CountryCode,
} from 'libphonenumber-js';

export type PhoneCountryOption = { value: string; label: string; countryCode: string };

/**
 * List of phone country options for dropdowns. Label shows only the calling code (e.g. "+1", "+44").
 * One option per unique calling code; sorted by code number ascending.
 */
export function getPhoneCountryOptions(): PhoneCountryOption[] {
  const countries = getCountries();
  const byCode = new Map<string, { value: string; countryCode: string }>();
  for (const cc of countries) {
    const callingCode = getCountryCallingCode(cc);
    const value = `+${callingCode}`;
    if (!byCode.has(value)) byCode.set(value, { value, countryCode: cc });
  }
  const options: PhoneCountryOption[] = Array.from(byCode.values()).map(({ value, countryCode }) => ({
    value,
    label: value,
    countryCode,
  }));
  options.sort((a, b) => {
    const numA = parseInt(a.value.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.value.replace(/\D/g, ''), 10) || 0;
    return numA - numB || a.countryCode.localeCompare(b.countryCode);
  });
  return options;
}

/** Normalize typed dial code to +digits (empty allowed while editing). */
export function normalizePhoneCountryCode(raw: string, allowEmpty = false): string {
  const trimmed = raw.trim();
  if (!trimmed) return allowEmpty ? '' : '+1';
  const digits = trimmed.replace(/^\+/, '').replace(/\D/g, '');
  if (!digits) return allowEmpty ? '' : '+1';
  return `+${digits}`;
}

/**
 * Validate a phone number (full international or national with default country).
 */
export function isValidPhone(value: string, defaultCountry?: CountryCode): boolean {
  if (!value || typeof value !== 'string') return false;
  return isValidPhoneNumber(value.trim(), defaultCountry);
}

/**
 * Parse and format to E.164 (e.g. +1234567890). Returns null if invalid.
 */
export function formatPhoneE164(value: string, defaultCountry?: CountryCode): string | null {
  if (!value || typeof value !== 'string') return null;
  const parsed = parsePhoneNumberFromString(value.trim(), defaultCountry);
  return parsed && isValidPhoneNumber(value.trim(), defaultCountry) ? parsed.format('E.164') : null;
}
