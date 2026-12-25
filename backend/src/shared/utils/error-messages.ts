import { z } from 'zod';

const number = (value: number | bigint) => value.toLocaleString('en-IN');

/** What people read when a value is refused. A message written in a schema itself always comes first. */
export const plainMessage: z.ZodErrorMap = (issue, context) => {
  switch (issue.code) {
    case 'too_big':
      if (issue.type === 'number') return { message: `That number is too big. The most is ${number(issue.maximum)}` };
      if (issue.type === 'string') return { message: `That is too long. The most is ${number(issue.maximum)} letters` };
      break;
    case 'too_small':
      if (issue.type === 'number') {
        return {
          message: issue.inclusive
            ? `That number is too small. The least is ${number(issue.minimum)}`
            : `Enter a number above ${number(issue.minimum)}`,
        };
      }
      if (issue.type === 'string') {
        return {
          message: issue.minimum === 1 ? 'This cannot be empty' : `That is too short. Use at least ${number(issue.minimum)} letters`,
        };
      }
      break;
    case 'invalid_type':
      if (issue.received === 'undefined' || issue.received === 'null') return { message: 'Something is missing. Please fill in every box' };
      if (issue.expected === 'number') return { message: 'Enter a number' };
      if (issue.expected === 'integer') return { message: 'Enter a whole number' };
      break;
  }
  return { message: context.defaultError };
};

z.setErrorMap(plainMessage);
