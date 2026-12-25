import { z } from 'zod';

const EARLIEST = Date.UTC(1950, 0, 1);
const LATEST = Date.UTC(2150, 0, 1);

/** A date people could really mean. The database cannot store years such as 275760. */
export const isoDate = z.string().refine((value) => {
  const time = Date.parse(value);
  return time >= EARLIEST && time < LATEST;
}, 'Enter a valid date');
