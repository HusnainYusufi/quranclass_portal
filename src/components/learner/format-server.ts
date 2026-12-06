import 'server-only';
import { getFormatter } from 'next-intl/server';
import { zoned } from './zoned-format';

/** Server-side formatter in the viewer's time zone. */
export async function zonedFormatter(timeZone: string) {
  return zoned(await getFormatter(), timeZone);
}
