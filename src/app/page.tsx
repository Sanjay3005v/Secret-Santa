"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Gift,
  Lock,
  Mail,
  Sparkles,
  Users,
  ArrowRight,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { CURRENCIES } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();

  // Create Room state
  const [roomName, setRoomName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [budget, setBudget] = useState("25");
  const [exchangeDate, setExchangeDate] = useState("");
  const [notes, setNotes] = useState("");
  const [includeAdmin, setIncludeAdmin] = useState(true);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminGiftPreferences, setAdminGiftPreferences] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // Join Room state
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setCreateError("");
    setCreating(true);

    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName,
          adminName,
          currency,
          budget: Number(budget),
          exchangeDate,
          notes,
          includeAdmin,
          adminEmail,
          adminGiftPreferences,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Could not create room.");
        setCreating(false);
        return;
      }

      const code = data.room.code as string;
      localStorage.setItem(`santa_admin_${code}`, data.adminToken);
      if (data.participantId) {
        localStorage.setItem(`santa_joined_${code}`, data.participantId);
      }
      router.push(`/room/${code}`);
    } catch {
      setCreateError("Network error while creating room. Please try again.");
      setCreating(false);
    }
  }

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setJoinError("");
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setJoinError("Please enter a valid 6-character room code.");
      return;
    }
    router.push(`/room/${cleaned}`);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      {/* Hero */}
      <header className="text-center mb-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-4 py-1.5 text-xs sm:text-sm font-medium text-amber-200 mb-4">
          <Sparkles className="h-4 w-4 text-amber-300" />
          Live Mobile &amp; Laptop Sync · Email-Only Reveal
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          🎅 North Pole{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-amber-300 to-emerald-300">
            Secret Santa
          </span>
        </h1>

        <p className="mt-3 max-w-2xl mx-auto text-sm sm:text-base text-emerald-100/80">
          Host a live Secret Santa room together on phones and laptops. Set the
          budget, collect gift wishlists, and send every match{" "}
          <strong className="text-amber-200">strictly by email</strong> so
          nobody can peek at a screen!
        </p>

        {/* Privacy feature pills */}
        <div className="mt-6 flex flex-wrap justify-center gap-2.5 text-xs text-emerald-100">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/80 border border-emerald-700/60 px-3 py-1.5">
            <Lock className="h-3.5 w-3.5 text-amber-300" />
            Host Cannot See Matches
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/80 border border-emerald-700/60 px-3 py-1.5">
            <Mail className="h-3.5 w-3.5 text-red-300" />
            Zero On-Screen Reveal
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/80 border border-emerald-700/60 px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
            Duplicate Protection
          </span>
        </div>
      </header>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create Room Card */}
        <section className="lg:col-span-7 rounded-2xl border border-amber-400/30 bg-emerald-950/75 backdrop-blur-md p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-600/90 text-white shadow-lg">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                Create a Secret Santa Room
              </h2>
              <p className="text-xs text-emerald-200/75">
                You&apos;ll be the Room Host (you can remove duplicates &amp;
                start the draw)
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateRoom} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1.5">
                  Room Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Family Christmas 2026"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1.5">
                  Your Name (Host) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Santa Claus"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1.5">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/80 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1.5">
                  Budget Limit *
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1.5">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" /> Exchange Date
                  </span>
                </label>
                <input
                  type="date"
                  value={exchangeDate}
                  onChange={(e) => setExchangeDate(e.target.value)}
                  className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1.5">
                Party Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Bring wrapped gifts to Grandma's living room at 7 PM!"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Optional toggle for admin participation */}
            <div className="rounded-xl border border-emerald-700/60 bg-emerald-900/35 p-4 space-y-3">
              <label className="flex items-center justify-between cursor-pointer gap-3">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Include me in the Secret Santa draw
                  </div>
                  <div className="text-xs text-emerald-200/75">
                    Turn off if you only want to manage the room without
                    receiving/giving a gift.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={includeAdmin}
                  onChange={(e) => setIncludeAdmin(e.target.checked)}
                  className="h-5 w-5 accent-red-500 rounded cursor-pointer shrink-0"
                />
              </label>

              {includeAdmin && (
                <div className="space-y-3 pt-2 border-t border-emerald-800/70">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1">
                      Your Email (for your Secret Santa match) *
                    </label>
                    <input
                      type="email"
                      required={includeAdmin}
                      placeholder="you@gmail.com"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="w-full rounded-xl border border-emerald-700/70 bg-emerald-950/70 px-3.5 py-2 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1">
                      Your Gift Preferences / Wishlist
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Cozy socks, dark chocolate, sci-fi books, no scented candles please!"
                      value={adminGiftPreferences}
                      onChange={(e) => setAdminGiftPreferences(e.target.value)}
                      className="w-full rounded-xl border border-emerald-700/70 bg-emerald-950/70 px-3.5 py-2 text-sm text-white placeholder:text-emerald-300/40 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {createError && (
              <p className="rounded-xl bg-red-950/80 border border-red-500/60 px-3.5 py-2.5 text-xs text-red-200">
                {createError}
              </p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 px-5 py-3 text-sm sm:text-base font-bold text-white shadow-lg shadow-red-900/40 transition disabled:opacity-60 cursor-pointer"
            >
              {creating ? "Opening North Pole Room..." : "Create Secret Santa Room"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* Join Room Card */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-emerald-600/40 bg-emerald-950/75 backdrop-blur-md p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-lg">
                <Users className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Join a Room</h2>
                <p className="text-xs text-emerald-200/75">
                  Got a room code or invite link? Jump right in!
                </p>
              </div>
            </div>

            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-1.5">
                  Room Code
                </label>
                <input
                  type="text"
                  maxLength={8}
                  placeholder="e.g. X7K9M2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-emerald-700/70 bg-emerald-900/50 px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.25em] text-amber-200 uppercase placeholder:text-emerald-300/30 placeholder:tracking-normal placeholder:text-sm focus:border-amber-400 focus:outline-none"
                />
              </div>

              {joinError && (
                <p className="rounded-xl bg-red-950/80 border border-red-500/60 px-3 py-2 text-xs text-red-200">
                  {joinError}
                </p>
              )}

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-sm sm:text-base font-bold text-white shadow-lg transition cursor-pointer"
              >
                Enter Room
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* How it works card */}
          <div className="rounded-2xl border border-emerald-800/60 bg-emerald-950/60 p-5 text-xs sm:text-sm text-emerald-100/85 space-y-2.5">
            <h3 className="font-bold text-amber-200 flex items-center gap-2">
              🎄 How Privacy Works
            </h3>
            <ol className="list-decimal list-inside space-y-1.5 text-emerald-100/80">
              <li>
                Host creates a room on laptop or phone and shares the{" "}
                <strong>QR code / link</strong>.
              </li>
              <li>
                Everyone joins live with their <strong>name</strong>,{" "}
                <strong>email</strong>, and <strong>gift preferences</strong>.
              </li>
              <li>
                Host can remove any duplicate entries, then clicks{" "}
                <strong>Draw &amp; Email</strong>.
              </li>
              <li>
                Matches are computed on the server and{" "}
                <strong>sent only to each person&apos;s email</strong> — never
                displayed on any screen!
              </li>
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}
