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

export type PhoneCountryOption = {
  value: string
  label: string
  countryCode: string
  countryName: string
}

const regionDisplayNames =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames !== "undefined"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null

function getCountryDisplayName(iso: string): string {
  try {
    return regionDisplayNames?.of(iso) ?? iso
  } catch {
    return iso
  }
}

/**
 * List of phone country options. One entry per unique calling code; sorted numerically.
 */
export function getPhoneCountryOptions(): PhoneCountryOption[] {
  const countries = getCountries();
  const byCode = new Map<string, { value: string; countryCode: string }>();
  for (const cc of countries) {
    const callingCode = getCountryCallingCode(cc);
    const value = `+${callingCode}`;
    if (!byCode.has(value)) byCode.set(value, { value, countryCode: cc });
  }
  const options: PhoneCountryOption[] = Array.from(byCode.values()).map(({ value, countryCode }) => {
    const countryName = getCountryDisplayName(countryCode)
    return {
      value,
      label: value,
      countryCode,
      countryName,
    }
  });
  options.sort((a, b) => {
    const numA = parseInt(a.value.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.value.replace(/\D/g, ''), 10) || 0;
    return numA - numB || a.countryCode.localeCompare(b.countryCode);
  });
  return options;
}

const DEFAULT_DIAL_CODE = "+966"

/** Normalize typed dial code to +digits (empty allowed while editing). */
export function normalizePhoneCountryCode(raw: string, allowEmpty = false): string {
  const trimmed = raw.trim();
  if (!trimmed) return allowEmpty ? "" : DEFAULT_DIAL_CODE;
  const digits = trimmed.replace(/^\+/, "").replace(/\D/g, "");
  if (!digits) return allowEmpty ? "" : DEFAULT_DIAL_CODE;
  return `+${digits}`;
}

/** Resolve display metadata for a dial code (flag, ISO, name). */
export function resolvePhoneCountryOption(
  dialCode: string,
  options?: PhoneCountryOption[],
): PhoneCountryOption | undefined {
  const normalized = normalizePhoneCountryCode(dialCode, true)
  const list = options ?? getPhoneCountryOptions()
  const exact = list.find((opt) => opt.value === normalized)
  if (exact) return exact
  const partial = [...list]
    .filter((opt) => normalized.startsWith(opt.value) || opt.value.startsWith(normalized))
    .sort((a, b) => b.value.length - a.value.length)[0]
  return partial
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

/**
 * Build and validate a phone from country calling code + national number.
 * Strips non-digits from the national part before validation (matches backend).
 */
export function buildAndValidatePhone(callingCode: string, nationalNumber: string): string | null {
  if (!callingCode?.trim() || !nationalNumber?.trim()) return null;
  const raw = `${callingCode.replace(/\s/g, '')}${nationalNumber.replace(/\D/g, '')}`;
  return formatPhoneE164(raw);
}

export type PhoneFieldParts = {
  phone: string
  phoneCountryCode: string
  phoneNumber: string
};

/**
 * Validate country code + national number and return API-ready phone fields (E.164 + parts).
 */
export function buildPhoneFieldsFromParts(
  callingCode: string,
  nationalNumber: string,
): PhoneFieldParts | null {
  const e164 = buildAndValidatePhone(callingCode, nationalNumber);
  if (!e164) return null;
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return null;
  return {
    phone: e164,
    phoneCountryCode: `+${parsed.countryCallingCode}`,
    phoneNumber: parsed.nationalNumber,
  };
}
