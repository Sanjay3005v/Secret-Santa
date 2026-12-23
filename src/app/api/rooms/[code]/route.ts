import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import {
  getRoomByCode,
  toPublicParticipant,
  verifyAdminToken,
} from "@/lib/server-room";
import { isMailerConfigured } from "@/lib/mailer";
import { Participant } from "@/lib/types";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const room = await getRoomByCode(code);
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const adminToken = req.headers.get("x-admin-token");
    const isAdmin = await verifyAdminToken(room.id, adminToken);

    const supabase = getSupabaseAdminClient();
    const { data: participants, error } = await supabase
      .from("participants")
      .select("*")
      .eq("room_id", room.id)
      .order("joined_at", { ascending: true });

    if (error) throw error;

    const list = (participants ?? []) as Participant[];
    const publicParticipants = list.map((p) => toPublicParticipant(p, list));

    return NextResponse.json({
      room,
      participants: publicParticipants,
      isAdmin,
      mailerConfigured: isMailerConfigured(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load room details";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const room = await getRoomByCode(code);
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const adminToken = req.headers.get("x-admin-token");
    const isAdmin = await verifyAdminToken(room.id, adminToken);
    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only the room host can update room settings." },
        { status: 403 }
      );
    }

    if (room.status !== "waiting") {
      return NextResponse.json(
        { error: "Room settings cannot be changed after the draw." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const updates: Record<string, unknown> = {};

    if (typeof body.name === "string" && body.name.trim().length >= 2) {
      updates.name = body.name.trim();
    }
    if (body.budget !== undefined) {
      const b = Number(body.budget);
      if (Number.isNaN(b) || b < 0) {
        return NextResponse.json(
          { error: "Invalid budget value." },
          { status: 400 }
        );
      }
      updates.budget = b;
    }
    if (typeof body.currency === "string" && body.currency.trim()) {
      updates.currency = body.currency.trim().toUpperCase();
    }
    if (typeof body.exchangeDate === "string") {
      updates.exchange_date = body.exchangeDate.trim();
    }
    if (typeof body.notes === "string") {
      updates.notes = body.notes.trim();
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ room });
    }

    const supabase = getSupabaseAdminClient();
    const { data: updated, error } = await supabase
      .from("rooms")
      .update(updates)
      .eq("id", room.id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ room: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update room settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const room = await getRoomByCode(code);
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const adminToken = req.headers.get("x-admin-token");
    const isAdmin = await verifyAdminToken(room.id, adminToken);
    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only the room host can delete this room." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("rooms").delete().eq("id", room.id);
    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete room";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
