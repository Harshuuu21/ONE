/** Scams start by moving the talk elsewhere, so posts carry no numbers, payment addresses or links. */
const PATTERNS = [
  /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/, // Mobile number
  /[\w.-]{2,}@[a-z]{2,}/i, // UPI address or email
  /https?:\/\/|www\.|\b(t|wa|telegram|discord)\.(me|gg)\b/i,
  /\b[\w-]+\.(com|net|org|io|xyz|info|app|ly|co\.in|in\/)/i,
];

export const hasContactDetails = (text: string) => PATTERNS.some((pattern) => pattern.test(text));
