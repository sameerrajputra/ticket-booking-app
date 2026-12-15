
export interface ConcertEvent {
    id: string;
    name: string;
    venue: string;
    venueTimezone: string;
    startsAt: string;
  }
  
  export type TierCode = 'VIP' | 'FRONT_ROW' | 'GA';
  
  export interface TicketTier {
    id: string;
    code: TierCode;
    name: string;
    priceCents: number;
    totalQuantity: number;
    availableQuantity: number;
  }
  
  export type BookingStatus =
    | 'PENDING'
    | 'CONFIRMED'
    | 'FAILED'
    | 'EXPIRED';
  
  export interface BookingItem {
    tierId: string;
    tierCode: TierCode;
    tierName: string;
    quantity: number;
    unitPriceCents: number;
    subtotalCents: number;
  }
  
  export interface Booking {
    id: string;
    eventId: string;
    status: BookingStatus;
    currency: 'USD';
    totalAmountCents: number;
    failureReason: string | null;
    expiresAt: string;
    createdAt: string;
    updatedAt: string;
    items: BookingItem[];
  }
  
  export interface BookingRequestItem {
    tierId: string;
    quantity: number;
  }
  
  export type SimulatedPayment = 'success' | 'fail';
  
  export type ApiErrorCode =
    | 'VALIDATION_ERROR'
    | 'INVALID_JSON'
    | 'RESOURCE_NOT_FOUND'
    | 'INVALID_TIER'
    | 'INSUFFICIENT_INVENTORY'
    | 'IDEMPOTENCY_KEY_REUSED'
    | 'BOOKING_IN_PROGRESS'
    | 'INTERNAL_SERVER_ERROR'
    | 'NETWORK_ERROR'
    | 'UNEXPECTED_RESPONSE'
    | 'SERVICE_UNAVAILABLE';
  
  export interface InsufficientInventoryDetails {
    tierId: string;
    tierCode: TierCode;
    requested: number;
    available: number;
  }
    