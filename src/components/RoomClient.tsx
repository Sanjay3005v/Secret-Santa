"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import confetti from "canvas-confetti";
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  Edit3,
  Gift,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import {
  CURRENCIES,
  formatBudget,
  PublicParticipant,
  Room,
} from "@/lib/types";

export function RoomClient({ code }: { code: string }) {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<PublicParticipant[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [joinedParticipantId, setJoinedParticipantId] = useState<string | null>(
    null
  );
  const [mailerConfigured, setMailerConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  // Share & QR UI
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  // Join form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [giftPreferences, setGiftPreferences] = useState("");
  const [avoidEmail, setAvoidEmail] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  // Admin edit settings
  const [editingSettings, setEditingSettings] = useState(false);
  const [editBudget, setEditBudget] = useState("25");
  const [editCurrency, setEditCurrency] = useState("USD");
  const [editDate, setEditDate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Draw / Resend / Delete state
  const [drawing, setDrawing] = useState(false);
  const [drawMessage, setDrawMessage] = useState("");
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [deletingRoom, setDeletingRoom] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/room/${code}`;
  }, [code]);

  const fetchRoom = useCallback(
    async (tokenOverride?: string | null) => {
      try {
        const token =
          tokenOverride !== undefined
            ? tokenOverride
            : localStorage.getItem(`santa_admin_${code}`);
        const savedJoined = localStorage.getItem(`santa_joined_${code}`);

        const res = await fetch(`/api/rooms/${code}`, {
          headers: token ? { "x-admin-token": token } : {},
          cache: "no-store",
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Room not found.");
          setLoading(false);
          return;
        }

        setAdminToken(token);
        setJoinedParticipantId(savedJoined);
        setRoom(data.room);
        setParticipants(data.participants ?? []);
        setIsAdmin(Boolean(data.isAdmin));
        setMailerConfigured(Boolean(data.mailerConfigured));
        setEditBudget(String(data.room.budget));
        setEditCurrency(data.room.currency);
        setEditDate(data.room.exchange_date || "");
        setEditNotes(data.room.notes || "");
        setError("");
      } catch {
        setError("Could not load room. Please refresh.");
      } finally {
        setLoading(false);
      }
    },
    [code]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchRoom();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchRoom]);

  // Supabase Realtime subscription for simultaneous mobile & laptop sync
  useEffect(() => {
    if (!room?.id) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`room-sync-${room.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${room.id}`,
        },
        () => {
          void fetchRoom();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "participants",
          filter: `room_id=eq.${room.id}`,
        },
        () => {
          void fetchRoom();
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id, fetchRoom]);

  async function handleCopyLink() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault();
    setJoinError("");
    setJoining(true);

    try {
      const res = await fetch(`/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          giftPreferences,
          avoidEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJoinError(data.error || "Could not join room.");
        setJoining(false);
        return;
      }

      localStorage.setItem(`santa_joined_${code}`, data.participant.id);
      setJoinedParticipantId(data.participant.id);
      setName("");
      setEmail("");
      setGiftPreferences("");
      setAvoidEmail("");
      await fetchRoom();
    } catch {
      setJoinError("Network error while joining.");
    } finally {
      setJoining(false);
    }
  }

  async function handleRemoveParticipant(participantId: string, pName: string) {
    if (!adminToken) return;
    if (
      !window.confirm(
        `Remove "${pName}" from the room? (Use this to remove duplicate or mistyped entries.)`
      )
    ) {
      return;
    }

    const res = await fetch(
      `/api/rooms/${code}/participants/${participantId}`,
      {
        method: "DELETE",
        headers: { "x-admin-token": adminToken },
      }
    );

    if (res.ok) {
      if (joinedParticipantId === participantId) {
        localStorage.removeItem(`santa_joined_${code}`);
        setJoinedParticipantId(null);
      }
      await fetchRoom();
    } else {
      const data = await res.json();
      alert(data.error || "Could not remove participant.");
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);

    try {
      const res = await fetch(`/api/rooms/${code}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": adminToken,
        },
        body: JSON.stringify({
          budget: Number(editBudget),
          currency: editCurrency,
          exchangeDate: editDate,
          notes: editNotes,
        }),
      });

      if (res.ok) {
        setEditingSettings(false);
        await fetchRoom();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to update settings.");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleDraw() {
    if (!adminToken) return;
    if (
      !window.confirm(
        `Ready to draw Secret Santa for ${participants.length} participants? Matches will be emailed privately and NEVER shown on screen!`
      )
    ) {
      return;
    }

    setDrawing(true);
    setDrawMessage("");

    try {
      const res = await fetch(`/api/rooms/${code}/draw`, {
        method: "POST",
        headers: { "x-admin-token": adminToken },
      });
      const data = await res.json();
      if (!res.ok) {
        setDrawMessage(data.error || "Draw failed.");
        setDrawing(false);
        return;
      }

      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.6 },
      });

      if (data.mailerConfigured) {
        setDrawMessage(
          `🎅 Draw complete! Sent ${data.sentCount} of ${data.total} Secret Santa emails.`
        );
      } else {
        setDrawMessage(
          `🎅 Draw saved privately on the server! Configure GMAIL_USER and GMAIL_APP_PASSWORD to send the ${data.total} emails.`
        );
      }

      await fetchRoom();
    } catch {
      setDrawMessage("Network error while running draw.");
    } finally {
      setDrawing(false);
    }
  }

  async function handleResend(participantId?: string) {
    if (!adminToken) return;
    setResendingId(participantId ?? "ALL");

    try {
      const res = await fetch(`/api/rooms/${code}/resend`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": adminToken,
        },
        body: JSON.stringify(participantId ? { participantId } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not resend email.");
      } else {
        setDrawMessage(
          `📧 Resent ${data.sentCount} email(s)${
            data.failedCount > 0 ? `, ${data.failedCount} failed` : ""
          }.`
        );
        await fetchRoom();
      }
    } finally {
      setResendingId(null);
    }
  }

  async function handleDeleteRoom() {
    if (!adminToken) return;
    if (
      !window.confirm(
        `Permanently delete "${room?.name}" (${code})? All participants and Secret Santa data will be removed.`
      )
    ) {
      return;
    }

    setDeletingRoom(true);
    try {
      const res = await fetch(`/api/rooms/${code}`, {
        method: "DELETE",
        headers: { "x-admin-token": adminToken },
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not delete room.");
        setDeletingRoom(false);
        return;
      }

      localStorage.removeItem(`santa_admin_${code}`);
      localStorage.removeItem(`santa_joined_${code}`);
      router.push("/");
    } catch {
      alert("Network error while deleting room.");
      setDeletingRoom(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center text-emerald-100">
        <div className="text-4xl animate-bounce mb-3">🎅</div>
        <p className="text-sm">Loading North Pole Room {code}...</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-500/40 bg-emerald-950/80 p-6 space-y-4">
          <div className="text-4xl">🦌</div>
          <h1 className="text-xl font-bold text-white">Room Not Found</h1>
          <p className="text-sm text-emerald-200/80">
            {error || `No room exists with code "${code}".`}
          </p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-red-600 hover:bg-red-500 px-5 py-2.5 text-sm font-bold text-white transition"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const alreadyJoinedInBrowser = participants.some(
    (p) => p.id === joinedParticipantId
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10 space-y-6">
      {/* Top Room Banner */}
      <header className="rounded-2xl border border-amber-400/35 bg-emerald-950/80 backdrop-blur-md p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1 text-xs font-bold text-white">
                🎅 Room {room.code}
              </span>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-xs font-semibold text-amber-200">
                  👑 You are Host
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
                  realtimeConnected
                    ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                    : "bg-slate-800/60 border-slate-600/40 text-slate-300"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    realtimeConnected
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-slate-400"
                  }`}
                />
                {realtimeConnected ? "Live Sync On" : "Sync Ready"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {room.name}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-200/80 mt-1">
              Hosted by <strong className="text-white">{room.admin_name}</strong>{" "}
              · Privacy Mode: Matches sent strictly via email
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/60 bg-emerald-900/60 hover:bg-emerald-800/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-300" /> Copied Link
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Copy Invite Link
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 px-3.5 py-2 text-xs sm:text-sm font-semibold text-amber-200 transition cursor-pointer"
            >
              <QrCode className="h-4 w-4" /> {showQr ? "Hide QR" : "Mobile QR"}
            </button>

            <button
              type="button"
              onClick={() => fetchRoom()}
              title="Refresh room"
              className="inline-flex items-center justify-center rounded-xl border border-emerald-700/60 bg-emerald-900/40 hover:bg-emerald-800/60 p-2 text-emerald-200 transition cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            {isAdmin && (
              <button
                type="button"
                disabled={deletingRoom}
                onClick={handleDeleteRoom}
                title="Delete room"
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-950/70 hover:bg-red-900/80 px-3 py-2 text-xs sm:text-sm font-semibold text-red-200 transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                {deletingRoom ? "Deleting..." : "Delete Room"}
              </button>
            )}
          </div>
        </div>

        {/* QR Code Panel for easy phone scanning */}
        {showQr && shareUrl && (
          <div className="mt-5 pt-5 border-t border-emerald-800/70 flex flex-col sm:flex-row items-center gap-5">
            <div className="rounded-2xl bg-white p-3 shadow-lg shrink-0">
              <QRCodeSVG value={shareUrl} size={140} />
            </div>
            <div className="text-center sm:text-left space-y-1.5">
              <div className="text-sm font-bold text-amber-200">
                Scan on your phone to join simultaneously!
              </div>
              <p className="text-xs text-emerald-200/80 max-w-md">
                Point your phone camera at this QR code or open{" "}
                <span className="font-mono text-white break-all">{shareUrl}</span>
              </p>
            </div>
          </div>
        )}

        {/* Room Budget / Date / Notes strip */}
        <div className="mt-5 pt-4 border-t border-emerald-800/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-4 text-xs sm:text-sm text-emerald-100">
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-amber-300" />
              Budget:{" "}
              <strong className="text-amber-200">
                {formatBudget(room.budget, room.currency)}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-red-300" />
              Date:{" "}
              <strong className="text-white">
                {room.exchange_date || "TBA"}
              </strong>
            </span>
            {room.notes && (
              <span className="text-emerald-200/90">📝 {room.notes}</span>
            )}
          </div>

          {isAdmin && room.status === "waiting" && (
            <button
              type="button"
              onClick={() => setEditingSettings((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {editingSettings ? "Cancel Edit" : "Edit Budget & Details"}
            </button>
          )}
        </div>

        {/* Admin Edit Settings Form */}
        {isAdmin && editingSettings && room.status === "waiting" && (
          <form
            onSubmit={handleSaveSettings}
            className="mt-4 rounded-xl border border-emerald-700/60 bg-emerald-900/40 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <div>
              <label className="block text-[11px] uppercase text-emerald-200 mb-1">
                Currency
              </label>
              <select
                value={editCurrency}
                onChange={(e) => setEditCurrency(e.target.value)}
                className="w-full rounded-lg border border-emerald-700 bg-emerald-950 px-2.5 py-2 text-xs text-white"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase text-emerald-200 mb-1">
                Budget
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={editBudget}
                onChange={(e) => setEditBudget(e.target.value)}
                className="w-full rounded-lg border border-emerald-700 bg-emerald-950 px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase text-emerald-200 mb-1">
                Exchange Date
              </label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full rounded-lg border border-emerald-700 bg-emerald-950 px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase text-emerald-200 mb-1">
                Notes
              </label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full rounded-lg border border-emerald-700 bg-emerald-950 px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div className="sm:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-lg bg-amber-500 hover:bg-amber-400 px-4 py-1.5 text-xs font-bold text-emerald-950 cursor-pointer"
              >
                {savingSettings ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </header>

      {/* Mailer warning if Gmail SMTP isn't configured yet */}
      {isAdmin && !mailerConfigured && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-950/60 px-4 py-3 text-xs sm:text-sm text-amber-100 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
          <div>
            <strong>Gmail SMTP not configured yet:</strong> Add{" "}
            <code className="text-amber-200">GMAIL_USER</code> and{" "}
            <code className="text-amber-200">GMAIL_APP_PASSWORD</code> to your
            environment variables (e.g.{" "}
            <code className="text-amber-200">.env.local</code> or Vercel) before
            running the draw so emails can be delivered.
          </div>
        </div>
      )}

      {drawMessage && (
        <div className="rounded-xl border border-emerald-400/50 bg-emerald-900/70 px-4 py-3 text-sm font-medium text-white flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-amber-300 shrink-0" />
          <span>{drawMessage}</span>
        </div>
      )}

      {/* POST-DRAW VIEW: Strictly No Peeking on Screen! */}
      {room.status === "drawn" ? (
        <div className="space-y-6">
          <section className="rounded-2xl border-2 border-amber-400/60 bg-gradient-to-b from-red-950/80 to-emerald-950/90 p-6 sm:p-8 text-center shadow-2xl">
            <div className="text-5xl mb-3">🎁✉️🎄</div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              The Sleigh Has Departed!
            </h2>
            <p className="mt-2 max-w-xl mx-auto text-sm sm:text-base text-amber-100/90">
              Check your <strong>email inbox</strong> (and spam folder just in
              case) to see who you are Secret Santa for and their gift wishlist.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-950/90 border border-amber-400/40 px-4 py-2 text-xs text-amber-200">
              <Lock className="h-4 w-4" />
              Anti-Peek Protection: Matches are NEVER shown on phones or laptops
              — not even to the host!
            </div>
          </section>

          {/* Participant Email Delivery Status (NO match details!) */}
          <section className="rounded-2xl border border-emerald-700/50 bg-emerald-950/75 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Mail className="h-5 w-5 text-amber-300" />
                Email Dispatch Status ({participants.length})
              </h3>
              {isAdmin && participants.some((p) => !p.email_sent) && (
                <button
                  type="button"
                  disabled={resendingId !== null}
                  onClick={() => handleResend()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-bold text-emerald-950 cursor-pointer disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {resendingId === "ALL" ? "Sending..." : "Resend All Pending"}
                </button>
              )}
            </div>

            <div className="divide-y divide-emerald-800/60">
              {participants.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-white text-sm flex items-center gap-2">
                      {p.name}
                      {p.is_admin && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200">
                          Host
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-emerald-300/75">
                      {p.masked_email}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        p.email_sent
                          ? "bg-emerald-500/20 text-emerald-200 border border-emerald-500/40"
                          : "bg-amber-500/20 text-amber-200 border border-amber-500/40"
                      }`}
                    >
                      {p.email_sent ? "Email Sent ✓" : "Pending / Not Sent"}
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={resendingId !== null}
                        onClick={() => handleResend(p.id)}
                        className="rounded-lg border border-emerald-600/60 bg-emerald-900/60 hover:bg-emerald-800 px-2.5 py-1 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                      >
                        {resendingId === p.id ? "Sending..." : "Resend"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* WAITING LOBBY: Join Form + Live Participants + Admin Controls */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Join Form (or Joined confirmation) */}
          <section className="lg:col-span-5 rounded-2xl border border-emerald-600/40 bg-emerald-950/75 backdrop-blur-md p-5 sm:p-6 shadow-xl">
            {alreadyJoinedInBrowser ? (
              <div className="text-center py-4 space-y-3">
                <div className="text-4xl">🎄</div>
                <h2 className="text-xl font-bold text-white">
                  You&apos;re in the Sleigh!
                </h2>
                <p className="text-xs sm:text-sm text-emerald-200/80">
                  Sit tight while everyone else joins on their phones or
                  laptops. Once the host starts the draw, your Secret Santa
                  match will arrive in your email!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(`santa_joined_${code}`);
                    setJoinedParticipantId(null);
                  }}
                  className="text-xs text-amber-300 hover:underline cursor-pointer"
                >
                  Add another person from this device
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white">
                    <UserPlus className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Join This Room
                    </h2>
                    <p className="text-xs text-emerald-200/75">
                      Enter your details &amp; gift wishlist
                    </p>
                  </div>
                </div>

                <form onSubmit={handleJoinRoom} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Alex"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1">
                      Your Email (Match sent here) *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="alex@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1">
                      Gift Preferences / Wishlist
                    </label>
                    <textarea
                      rows={3}
                      placeholder="e.g. Coffee mugs, board games, size M hoodies, no nuts..."
                      value={giftPreferences}
                      onChange={(e) => setGiftPreferences(e.target.value)}
                      className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1">
                      Avoid Pairing With (Optional Email)
                    </label>
                    <input
                      type="email"
                      placeholder="partner@gmail.com (e.g. spouse)"
                      value={avoidEmail}
                      onChange={(e) => setAvoidEmail(e.target.value)}
                      className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  {joinError && (
                    <p className="rounded-xl bg-red-950/80 border border-red-500/60 px-3 py-2 text-xs text-red-200">
                      {joinError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={joining}
                    className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-lg transition disabled:opacity-60 cursor-pointer"
                  >
                    {joining ? "Joining Sleigh..." : "🎁 Join Secret Santa"}
                  </button>
                </form>
              </>
            )}
          </section>

          {/* Right: Live Participants & Host Draw Controls */}
          <section className="lg:col-span-7 rounded-2xl border border-amber-400/30 bg-emerald-950/75 backdrop-blur-md p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="h-5 w-5 text-amber-300" />
                Participants ({participants.length})
              </h2>
              <span className="text-xs text-emerald-200/75">
                Minimum 3 needed to draw
              </span>
            </div>

            {participants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-emerald-700/60 p-8 text-center text-sm text-emerald-200/70">
                No elves have joined yet! Share the room link or QR code so
                everyone can hop in from their phone or laptop.
              </div>
            ) : (
              <div className="space-y-2.5">
                {participants.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-emerald-800/70 bg-emerald-900/40 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white text-sm">
                          {p.name}
                        </span>
                        {p.is_admin && (
                          <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                            Host
                          </span>
                        )}
                        <span className="text-xs text-emerald-300/70">
                          {p.masked_email}
                        </span>
                      </div>

                      {p.has_wishlist && (
                        <p className="text-xs text-emerald-200/75">
                          <Gift className="inline h-3.5 w-3.5 text-red-300 mr-1 -mt-0.5" />
                          Wishlist saved privately (only their Secret Santa sees it)
                        </p>
                      )}

                      {p.avoid_label && (
                        <p className="text-[11px] text-amber-200/80">
                          <ShieldAlert className="inline h-3 w-3 mr-1 -mt-0.5" />
                          Avoids pairing with: {p.avoid_label}
                        </p>
                      )}
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemoveParticipant(p.id, p.name)}
                        title="Remove duplicate user"
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/60 hover:bg-red-900/80 px-2.5 py-1.5 text-xs font-medium text-red-200 transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Remove</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Admin-only Draw Action */}
            {isAdmin ? (
              <div className="pt-3 border-t border-emerald-800/70 space-y-3">
                <button
                  type="button"
                  disabled={participants.length < 3 || drawing}
                  onClick={handleDraw}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-amber-500 hover:from-red-500 hover:to-amber-400 px-5 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-xl transition disabled:opacity-45 cursor-pointer"
                >
                  {drawing
                    ? "Drawing Names & Sending Emails..."
                    : "🎅 Draw Names & Send Secret Santa Emails"}
                </button>
                <p className="text-[11px] text-center text-emerald-200/75">
                  As Host, you can remove duplicate entries above, but you will{" "}
                  <strong>never</strong> see who got whom.
                </p>
              </div>
            ) : (
              <div className="pt-3 border-t border-emerald-800/70 text-center text-xs text-emerald-200/75">
                Waiting for <strong>{room.admin_name}</strong> to start the
                Secret Santa draw...
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
