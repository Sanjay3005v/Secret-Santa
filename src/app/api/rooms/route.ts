import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/server-room";
import {
  generateAdminToken,
  generateRoomCode,
  normalizeEmail,
} from "@/lib/secret-santa";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const roomName = String(body.roomName ?? "").trim();
    const adminName = String(body.adminName ?? "").trim();
    const budget = Number(body.budget ?? 25);
    const currency = String(body.currency ?? "USD").trim().toUpperCase();
    const exchangeDate = String(body.exchangeDate ?? "").trim();
    const notes = String(body.notes ?? "").trim();
    const includeAdmin = Boolean(body.includeAdmin);
    const adminEmail = normalizeEmail(String(body.adminEmail ?? ""));
    const adminGiftPreferences = String(
      body.adminGiftPreferences ?? ""
    ).trim();

    if (!roomName || roomName.length < 2) {
      return NextResponse.json(
        { error: "Please enter a room name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!adminName || adminName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name as the room host." },
        { status: 400 }
      );
    }

    if (Number.isNaN(budget) || budget < 0) {
      return NextResponse.json(
        { error: "Please enter a valid non-negative budget." },
        { status: 400 }
      );
    }

    if (includeAdmin && !EMAIL_REGEX.test(adminEmail)) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid email address so we can send your Secret Santa match.",
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();

    // Generate a unique 6-character room code
    let code = generateRoomCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data: existing } = await supabase
        .from("rooms")
        .select("id")
        .eq("code", code)
        .maybeSingle();
      if (!existing) break;
      code = generateRoomCode();
    }

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .insert({
        code,
        name: roomName,
        admin_name: adminName,
        budget,
        currency,
        exchange_date: exchangeDate,
        notes,
        status: "waiting",
      })
      .select("*")
      .single();

    if (roomError || !room) {
      throw roomError ?? new Error("Failed to create room.");
    }

    const adminToken = generateAdminToken();
    const { error: secretError } = await supabase.from("room_secrets").insert({
      room_id: room.id,
      admin_token: adminToken,
    });

    if (secretError) {
      await supabase.from("rooms").delete().eq("id", room.id);
      throw secretError;
    }

    let participantId: string | null = null;
    if (includeAdmin) {
      const { data: participant, error: partError } = await supabase
        .from("participants")
        .insert({
          room_id: room.id,
          name: adminName,
          email: adminEmail,
          gift_preferences: adminGiftPreferences,
          avoid_email: "",
          is_admin: true,
        })
        .select("id")
        .single();

      if (partError) {
        await supabase.from("rooms").delete().eq("id", room.id);
        throw partError;
      }
      participantId = participant?.id ?? null;
    }

    return NextResponse.json(
      {
        room,
        adminToken,
        participantId,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create room error:", err);
    const message = getErrorMessage(err, "Failed to create Secret Santa room");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
