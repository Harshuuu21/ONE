/** Every way a payment can be made in India, as stored in `transactions.paymentMethod`. */
export const PAYMENT_METHODS = [
  'UPI',
  'UPI_LITE',
  'CARD', // Debit card
  'CREDIT_CARD',
  'NET_BANKING',
  'NEFT',
  'RTGS',
  'IMPS',
  'BANK_TRANSFER', // The bank did not say which rail was used
  'CHEQUE',
  'AUTOPAY', // NACH, ECS, UPI AutoPay and standing instructions
  'ATM',
  'WALLET',
  'FASTAG',
  'PAY_LATER',
  'PREPAID_CARD', // Meal, gift and metro cards
  'E_RUPEE',
  'BANK_CHARGE',
  'CASH',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
