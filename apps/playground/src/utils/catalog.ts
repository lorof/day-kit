/** Demonstration data for selectors. Labels only; no calendar logic. */
export const localeOptions: readonly { value: string; label: string }[] = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'de-DE', label: 'Deutsch' },
  { value: 'ru-RU', label: 'Русский' },
  { value: 'he-IL', label: 'עברית (RTL)' },
  { value: 'ar-SA', label: 'العربية (RTL)' },
  { value: 'fa-IR', label: 'فارسی (RTL)' },
  { value: 'zh-CN', label: '中文' },
  { value: 'ko-KR', label: '한국어' },
  { value: 'ja-JP', label: '日本語' },
  { value: 'th-TH', label: 'ไทย' },
  { value: 'am-ET', label: 'አማርኛ' },
  { value: 'hi-IN', label: 'हिन्दी' },
]

export const browserTimeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone

export const timeZoneOptions: readonly string[] = [
  ...new Set([
    browserTimeZone,
    'UTC',
    'America/New_York',
    'America/Santiago',
    'Europe/Berlin',
    'Asia/Tashkent',
    'Asia/Kathmandu',
    'Asia/Jerusalem',
    'Asia/Tehran',
    'Asia/Tokyo',
    'Australia/Lord_Howe',
    'Pacific/Apia',
  ]),
]

export const weekdayOptions: readonly { value: string; label: string }[] = [
  { value: 'locale', label: 'From locale' },
  { value: '0', label: 'Sunday' },
  { value: '1', label: 'Monday' },
  { value: '6', label: 'Saturday' },
]
