import type { LegalSection } from './components/legal-page'

export const LEGAL_UPDATED = '25 December 2026'

/** Google Play asks for a way to reach the people behind the app. Set it before a public launch. */
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL

const CONTACT: LegalSection[] = SUPPORT_EMAIL ? [{ title: 'Contact', body: [`Write to ${SUPPORT_EMAIL}.`] }] : []

/** Plain descriptions of what the app does. A lawyer should read both before a public launch. */
export const TERMS: LegalSection[] = [
  {
    title: 'What ONE is',
    body: [
      'ONE helps you see and plan your own money. It is not a bank, a lender or an investment adviser, and it never moves your money.',
      'Figures come from your payment alerts, your linked accounts and what you enter. They can be incomplete or late, so check your bank before a decision that matters.',
    ],
  },
  {
    title: 'Who can use it',
    body: ['You must be 18 or older, live in India and use a mobile number that is yours. Keep your phone and login codes to yourself.'],
  },
  {
    title: 'Circles',
    body: [
      'Be kind and stay on topic. You may not ask for or collect money, give share or investment tips, post private details of anyone, or post anything hateful, sexual or illegal.',
      'Posts can be reported. We hide or remove what breaks these rules and may close accounts that keep breaking them. What other people write is their opinion, not advice from ONE.',
    ],
  },
  {
    title: 'Sample data',
    body: ['Records marked Demo are made up so you can try the app. They are not your money.'],
  },
  {
    title: 'Stopping',
    body: ['You can delete your account at any time in Settings, under Your details. We may change these terms, and will ask again if a change matters.'],
  },
]

export const PRIVACY: LegalSection[] = [
  {
    title: 'What we store',
    body: [
      'Your mobile number, the name and email you give us, your payments, goals, trips, and what you post in circles.',
      'For each payment: the amount, the shop or UPI ID, the time, how you paid, the last digits of the account and, when the bank mentions it, the balance.',
    ],
  },
  {
    title: 'Messages and notifications on Android',
    body: [
      'If you allow it, the app reads bank messages and payment app notifications to find payments, also while the app is closed. This happens on your phone.',
      'The text of your messages is never sent to us. Personal messages and login codes are skipped. You can stop this under Automatic tracking, or take the permission back in your phone settings.',
    ],
  },
  {
    title: 'Receipt photos',
    body: ['Photos are read on your phone and deleted from the app straight after. They are not uploaded.'],
  },
  {
    title: 'What others see',
    body: ['People in circles see the community name you choose and what you write. They never see your payments, balances or phone number.'],
  },
  {
    title: 'Who we share it with',
    body: ['We do not sell your data or use it for ads. We do not count visits or follow you around the web. Bank data is only fetched through an Account Aggregator after you approve it, and you can withdraw that in Settings.'],
  },
  {
    title: 'Your choices',
    body: ['You can correct your details, remove a phone, sign out everywhere and delete your account in Settings. Deleting your account erases your records for good.'],
  },
  ...CONTACT,
]

export const DELETE_ACCOUNT: LegalSection[] = [
  {
    title: 'How to delete it',
    body: [
      'Log in to ONE in the app or on this website with your mobile number.',
      'Open Settings, then Your details, and choose Delete account. Type DELETE to confirm.',
    ],
  },
  {
    title: 'What is erased',
    body: [
      'Your name, email and mobile number, payments, cash records, goals, trips, posts, replies and connected phones are erased straight away. This cannot be undone.',
      'Copies in our backups are gone after about two weeks.',
    ],
  },
  {
    title: 'What stays',
    body: ['A note that an account was deleted, and sign-in times without your name, number or address. They no longer lead back to you.'],
  },
  ...CONTACT,
]
