import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getRoomByCode, verifyAdminToken } from "@/lib/server-room";
import { decryptAssignment, hashGiverId } from "@/lib/crypto-assignments";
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
        { error: "Only the room host can resend Secret Santa emails." },
        { status: 403 }
      );
    }

    if (room.status !== "drawn") {
      return NextResponse.json(
        { error: "The draw has not happened yet." },
        { status: 400 }
      );
    }

    if (!isMailerConfigured()) {
      return NextResponse.json(
        {
          error:
            "Gmail SMTP is not configured yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in your environment variables.",
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const targetParticipantId =
      typeof body.participantId === "string" ? body.participantId : null;

    const supabase = getSupabaseAdminClient();
    const { data: participantsData, error: partError } = await supabase
      .from("participants")
      .select("*")
      .eq("room_id", room.id);

    if (partError) throw partError;
    const participants = (participantsData ?? []) as Participant[];
    const byId = new Map(participants.map((p) => [p.id, p]));

    let assignmentQuery = supabase
      .from("assignments")
      .select("encrypted_payload")
      .eq("room_id", room.id);

    if (targetParticipantId) {
      assignmentQuery = assignmentQuery.eq(
        "giver_hash",
        hashGiverId(room.id, targetParticipantId)
      );
    }

    const { data: encryptedRows, error: assignError } = await assignmentQuery;
    if (assignError) throw assignError;

    const decryptedPairs = (encryptedRows ?? []).map((row) =>
      decryptAssignment(row.encrypted_payload as string)
    );

    const toSend = decryptedPairs.filter((a) => {
      if (targetParticipantId) return true;
      const giver = byId.get(a.giver_id);
      return giver && !giver.email_sent;
    });

    let sentCount = 0;
    let failedCount = 0;

    for (const pair of toSend) {
      const giver = byId.get(pair.giver_id);
      const receiver = byId.get(pair.receiver_id);
      if (!giver || !receiver) continue;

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
        sentCount++;
        await supabase
          .from("participants")
          .update({ email_sent: true })
          .eq("id", giver.id);
      } else {
        failedCount++;
      }
    }

    // Strictly return only counts — never reveal who got whom!
    return NextResponse.json({
      ok: true,
      sentCount,
      failedCount,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to resend emails";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
