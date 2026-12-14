export interface TicketTierDto {
    id: string;
    code: string;
    name: string;
    priceCents: number;
    totalQuantity: number;
    availableQuantity: number;
  }


export interface TierRow {
  id: string;
  code: string;
  name: string;
  price_cents: number;
}