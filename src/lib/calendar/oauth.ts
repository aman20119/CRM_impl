import "server-only";
import { CALENDAR_PROVIDERS, type CalendarProviderId } from "@/lib/constants";

export const OAUTH_COOKIE = "ah_cal_oauth";
export const OAUTH_AUDIENCE = "calendar-oauth";

export function parseProvider(param: string): CalendarProviderId | null {
  const id = param.toUpperCase();
  return (CALENDAR_PROVIDERS as readonly string[]).includes(id) ? (id as CalendarProviderId) : null;
}
