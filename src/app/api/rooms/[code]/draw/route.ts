import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getRoomByCode, verifyAdminToken } from "@/lib/server-room";
import { generateSecretSantaPairings } from "@/lib/secret-santa";
import { encryptAssignment, hashGiverId } from "@/lib/crypto-assignments";
import { isMailerConfigured, sendSecretSantaEmail } from "@/lib/mailer";
import { Participant } from "@/lib/types";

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

    const adminToken = req.headers.get("x-admin-token");
    const isAdmin = await verifyAdminToken(room.id, adminToken);
    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only the room host can start the Secret Santa draw." },
        { status: 403 }
      );
    }

    if (room.status === "drawn") {
      return NextResponse.json(
        { error: "The Secret Santa draw has already been completed!" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { data: participantsData, error: partError } = await supabase
      .from("participants")
      .select("*")
      .eq("room_id", room.id)
      .order("joined_at", { ascending: true });

    if (partError) throw partError;
    const participants = (participantsData ?? []) as Participant[];

    const pairings = generateSecretSantaPairings(participants);

    const assignmentRows = pairings.map((pair) => ({
      room_id: room.id,
      giver_hash: hashGiverId(room.id, pair.giver_id),
      encrypted_payload: encryptAssignment(pair.giver_id, pair.receiver_id),
    }));

    const { error: insertError } = await supabase
      .from("assignments")
      .insert(assignmentRows);

    if (insertError) throw insertError;

    const { error: updateRoomError } = await supabase
      .from("rooms")
      .update({
        status: "drawn",
        drawn_at: new Date().toISOString(),
      })
      .eq("id", room.id);

    if (updateRoomError) throw updateRoomError;

    const byId = new Map(participants.map((p) => [p.id, p]));
    const mailerReady = isMailerConfigured();

    let sentCount = 0;
    let failedCount = 0;

    if (mailerReady) {
      const results = await Promise.all(
        pairings.map(async (pair) => {
          const giver = byId.get(pair.giver_id)!;
          const receiver = byId.get(pair.receiver_id)!;

          const res = await sendSecretSantaEmail({
            toEmail: giver.email,
            giverName: giver.name,
            receiverName: receiver.name,
            receiverGiftPreferences: receiver.gift_preferences,
            roomName: room.name,
            roomCode: room.code,
            budget: room.budget,
            currency: room.currency,
            exchangeDate: room.exchange_date,
            notes: room.notes,
          });

          if (res.sent) {
            await supabase
              .from("participants")
              .update({ email_sent: true })
              .eq("id", giver.id);
          }
          return res.sent;
        })
      );

      sentCount = results.filter(Boolean).length;
      failedCount = results.length - sentCount;
    } else {
      failedCount = pairings.length;
    }

    // Strictly return only counts — never return who got whom!
    return NextResponse.json({
      ok: true,
      total: participants.length,
      sentCount,
      failedCount,
      mailerConfigured: mailerReady,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run Secret Santa draw";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
