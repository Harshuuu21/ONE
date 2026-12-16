const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&auto=format&fit=crop&q=80`;

/** Picture and emoji for goals whose owner did not choose one. */
const LOOKS: { match: RegExp; image: string; emoji: string }[] = [
  { match: /travel|trip|holiday/i, image: photo('1579033461380-adb47c3eb938'), emoji: '✈️' },
  { match: /emergency|medical|health/i, image: photo('1579621970563-ebec7560ff3e'), emoji: '🛡️' },
  { match: /tech|electronic|software|equipment/i, image: photo('1517336714731-489689fd1ca8'), emoji: '💻' },
  { match: /living|home|house|infrastructure/i, image: photo('1502672260266-1c1ef2d93688'), emoji: '🏡' },
  { match: /business/i, image: photo('1497366216548-37526070297c'), emoji: '💼' },
  { match: /passion|hobby/i, image: photo('1442512595331-e89e73853f31'), emoji: '☕' },
  { match: /vehicle|car|bike/i, image: photo('1533473359331-0135ef1b58bf'), emoji: '🚗' },
  { match: /education|course/i, image: photo('1523240795612-9a054b0db644'), emoji: '🎓' },
  { match: /milestone|wedding/i, image: photo('1519741497674-611481863552'), emoji: '🎉' },
  { match: /invest/i, image: photo('1611974789855-9c2a0a7236a3'), emoji: '📈' },
];

export const goalPresentation = (category: string) =>
  LOOKS.find((look) => look.match.test(category)) ?? { image: photo('1579621970563-ebec7560ff3e'), emoji: '🎯' };
