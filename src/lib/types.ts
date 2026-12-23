export type RoomStatus = "waiting" | "drawn";

export interface Room {
  id: string;
  code: string;
  name: string;
  admin_name: string;
  budget: number;
  currency: string;
  exchange_date: string;
  notes: string;
  status: RoomStatus;
  created_at: string;
  drawn_at: string | null;
}

export interface Participant {
  id: string;
  room_id: string;
  name: string;
  email: string;
  gift_preferences: string;
  avoid_email: string;
  is_admin: boolean;
  email_sent: boolean;
  joined_at: string;
}

export interface PublicParticipant {
  id: string;
  room_id: string;
  name: string;
  masked_email: string;
  gift_preferences: string;
  avoid_label: string;
  is_admin: boolean;
  email_sent: boolean;
  joined_at: string;
}

export const CURRENCIES = [
  { code: "USD", symbol: "$", label: "USD ($)" },
  { code: "EUR", symbol: "€", label: "EUR (€)" },
  { code: "GBP", symbol: "£", label: "GBP (£)" },
  { code: "INR", symbol: "₹", label: "INR (₹)" },
  { code: "CAD", symbol: "CA$", label: "CAD (CA$)" },
  { code: "AUD", symbol: "A$", label: "AUD (A$)" },
  { code: "JPY", symbol: "¥", label: "JPY (¥)" },
] as const;

export function formatBudget(budget: number, currency: string): string {
  const found = CURRENCIES.find((c) => c.code === currency);
  const symbol = found ? found.symbol : `${currency} `;
  return `${symbol}${Number(budget).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })}`;
}
