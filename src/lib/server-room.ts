import { getSupabaseAdminClient } from "./supabase";
import { maskEmail } from "./secret-santa";
import { Participant, PublicParticipant, Room } from "./types";

export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof (err as { message: unknown }).message === "string"
  ) {
    return (err as { message: string }).message;
  }
  return fallback;
}

export async function getRoomByCode(code: string): Promise<Room | null> {
  const supabase = getSupabaseAdminClient();
  const normalized = code.trim().toUpperCase();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("code", normalized)
    .maybeSingle();

  if (error) throw error;
  return data as Room | null;
}

export async function verifyAdminToken(
  roomId: string,
  token: string | null
): Promise<boolean> {
  if (!token) return false;
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("room_secrets")
    .select("admin_token")
    .eq("room_id", roomId)
    .maybeSingle();

  if (error || !data) return false;
  return data.admin_token === token;
}

export function toPublicParticipant(
  p: Participant,
  allParticipants: Participant[]
): PublicParticipant {
  let avoidLabel = "";
  if (p.avoid_email) {
    const match = allParticipants.find(
      (other) => other.email.toLowerCase() === p.avoid_email.toLowerCase()
    );
    avoidLabel = match ? match.name : maskEmail(p.avoid_email);
  }

  return {
    id: p.id,
    room_id: p.room_id,
    name: p.name,
    masked_email: maskEmail(p.email),
    has_wishlist: Boolean(p.gift_preferences && p.gift_preferences.trim().length > 0),
    avoid_label: avoidLabel,
    is_admin: p.is_admin,
    email_sent: p.email_sent,
    joined_at: p.joined_at,
  };
}
