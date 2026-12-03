import defaults from "./defaults.json";
export const APP_LOCALE = defaults.locale;
export const BUSINESS_TIMEZONE = defaults.businessTimezone;
export const BUSINESS_UTC_OFFSET = defaults.businessUtcOffset;
type DateInput = Date | string | number;

const currencyFormatter = new Intl.NumberFormat(APP_LOCALE, {
  style: "currency",
  currency: defaults.currency,
  maximumFractionDigits: 0,
});
const dateTimeFormatter = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: BUSINESS_TIMEZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});
const timeFormatter = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: BUSINESS_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const businessDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const money = (value: number) => currencyFormatter.format(value);
export const formatDateTime = (value: DateInput) =>
  dateTimeFormatter.format(new Date(value));
export const formatTime = (value: DateInput) =>
  timeFormatter.format(new Date(value));
export function businessDate(value: DateInput = new Date()) {
  const parts = businessDateFormatter.formatToParts(new Date(value));
  const part = (name: string) => parts.find((p) => p.type === name)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function businessDayRange(from: string, to: string) {
  return {
    start: new Date(`${from}T00:00:00${BUSINESS_UTC_OFFSET}`),
    end: new Date(`${to}T23:59:59.999${BUSINESS_UTC_OFFSET}`),
  };
}
