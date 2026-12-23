import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getRoomByCode, toPublicParticipant } from "@/lib/server-room";
import { normalizeEmail } from "@/lib/secret-santa";
import { Participant } from "@/lib/types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const room = await getRoomByCode(code);
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    if (room.status !== "waiting") {
      return NextResponse.json(
        {
          error:
            "This Secret Santa draw has already happened! New participants cannot join.",
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = normalizeEmail(String(body.email ?? ""));
    const giftPreferences = String(body.giftPreferences ?? "").trim();
    const avoidEmail = normalizeEmail(String(body.avoidEmail ?? ""));

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (avoidEmail && avoidEmail === email) {
      return NextResponse.json(
        { error: "You cannot list your own email in 'Avoid pairing with'." },
        { status: 400 }
      );
    }

    if (avoidEmail && !EMAIL_REGEX.test(avoidEmail)) {
      return NextResponse.json(
        { error: "The 'Avoid pairing with' email address is invalid." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { data: existing } = await supabase
      .from("participants")
      .select("id")
      .eq("room_id", room.id)
      .eq("email", email)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          error:
            "This email is already in the room! Ask the room host to remove a duplicate entry if needed.",
        },
        { status: 409 }
      );
    }

    const { data: inserted, error } = await supabase
      .from("participants")
      .insert({
        room_id: room.id,
        name,
        email,
        gift_preferences: giftPreferences,
        avoid_email: avoidEmail,
        is_admin: false,
      })
      .select("*")
      .single();

    if (error || !inserted) {
      throw error ?? new Error("Failed to join room.");
    }

    const { data: allParticipants } = await supabase
      .from("participants")
      .select("*")
      .eq("room_id", room.id);

    const publicParticipant = toPublicParticipant(
      inserted as Participant,
      (allParticipants ?? []) as Participant[]
    );

    return NextResponse.json({ participant: publicParticipant }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to join Secret Santa room";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
