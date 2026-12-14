export type SimulatedOutcome = 'success' | 'fail';

export interface ChargeRequestDto {
  bookingId: string;
  amountCents: number;
  currency: 'USD';
  /** Forces the outcome; useful for demos and tests. */
  simulate?: SimulatedOutcome;
}

export type PaymentResult = { status: 'succeeded' } | { status: 'failed'; reason: string };