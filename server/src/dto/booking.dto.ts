import { RefactoredItem } from "../modules/bookings/bookings.validation.js";
import { SimulatedOutcome } from "./payment.dto.js";

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'EXPIRED';

export interface BookingItemDto {
    tierId: string;
    tierCode: string;
    tierName: string;
    quantity: number;
    unitPriceCents: number;
    subtotalCents: number;
  }
  
  export interface BookingDto {
    id: string;
    eventId: string;
    status: BookingStatus;
    currency: 'USD';
    totalAmountCents: number;
    failureReason: string | null;
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
    items: BookingItemDto[];
  }
  
  export interface CreateBookingInput {
    eventId: string;
    userId: string;
    idempotencyKey: string;
    requestHash: string;
    /** Already canonical: merged and sorted by tierId (see canonicalizeItems). */
    items: RefactoredItem[];
    simulatePayment?: SimulatedOutcome;
  }
  
  export interface CreateBookingResult {
    booking: BookingDto;
    /** true when an earlier request with the same Idempotency-Key is returned. */
    replayed: boolean;
  }