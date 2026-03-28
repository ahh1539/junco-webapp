const locale = "en-US" as const;

const baseOptions: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
};

function displayOptions(includeYear: boolean): Intl.DateTimeFormatOptions {
  return includeYear ? { ...baseOptions, year: "numeric" } : baseOptions;
}

/** ISO 8601 instant from the API (e.g. `created_at`, `received_at`). */
export function formatInstantDate(
  iso: string,
  options?: { includeYear?: boolean }
): string {
  const includeYear = options?.includeYear !== false;
  return new Date(iso).toLocaleDateString(locale, displayOptions(includeYear));
}

/** Calendar date `YYYY-MM-DD` from the API — local midnight avoids TZ day shift. */
export function formatCalendarDate(
  calendarDay: string,
  options?: { includeYear?: boolean }
): string {
  const includeYear = options?.includeYear !== false;
  return new Date(`${calendarDay}T00:00:00`).toLocaleDateString(
    locale,
    displayOptions(includeYear)
  );
}
