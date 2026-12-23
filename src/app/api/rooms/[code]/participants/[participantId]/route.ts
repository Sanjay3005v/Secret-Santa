import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getRoomByCode, verifyAdminToken } from "@/lib/server-room";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ code: string; participantId: string }> }
) {
  try {
    const { code, participantId } = await context.params;
    const room = await getRoomByCode(code);
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const adminToken = req.headers.get("x-admin-token");
    const isAdmin = await verifyAdminToken(room.id, adminToken);
    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only the room host can remove duplicate participants." },
        { status: 403 }
      );
    }

    if (room.status !== "waiting") {
      return NextResponse.json(
        { error: "Cannot remove participants after the draw has completed." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from("participants")
      .delete()
      .eq("id", participantId)
      .eq("room_id", room.id);

    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to remove participant";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
