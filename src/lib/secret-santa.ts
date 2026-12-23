import crypto from "crypto";

export interface DrawCandidate {
  id: string;
  name: string;
  email: string;
  avoid_email?: string;
}

export interface DrawAssignment {
  giver_id: string;
  receiver_id: string;
}

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function generateAdminToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0) return "***";
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a valid Secret Santa derangement:
 * - Requires at least 3 participants (2 participants would make assignments obvious).
 * - Nobody is assigned to themselves.
 * - Nobody is assigned to their `avoid_email` (if specified).
 * - Uses randomized backtracking so constrained graphs (e.g. couples) still succeed.
 */
export function generateSecretSantaPairings(
  candidates: DrawCandidate[]
): DrawAssignment[] {
  if (candidates.length < 3) {
    throw new Error(
      "At least 3 participants are required so nobody knows who got whom!"
    );
  }

  const n = candidates.length;
  const normalizedEmails = candidates.map((c) => normalizeEmail(c.email));

  // Build allowed receiver indices for each giver
  const allowedByGiver: number[][] = candidates.map((giver, giverIdx) => {
    const avoid = giver.avoid_email ? normalizeEmail(giver.avoid_email) : "";
    const allowed: number[] = [];
    for (let rIdx = 0; rIdx < n; rIdx++) {
      if (rIdx === giverIdx) continue;
      if (avoid && normalizedEmails[rIdx] === avoid) continue;
      allowed.push(rIdx);
    }
    return shuffleArray(allowed);
  });

  // Order givers by fewest options first (MRV heuristic) for fast backtracking
  const giverOrder = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => allowedByGiver[a].length - allowedByGiver[b].length
  );

  for (const gIdx of giverOrder) {
    if (allowedByGiver[gIdx].length === 0) {
      throw new Error(
        `No valid Secret Santa match available for ${candidates[gIdx].name} due to exclusion rules.`
      );
    }
  }

  const usedReceivers = new Array<boolean>(n).fill(false);
  const chosenReceiver = new Array<number>(n).fill(-1);

  function backtrack(step: number): boolean {
    if (step === n) return true;
    const gIdx = giverOrder[step];
    for (const rIdx of allowedByGiver[gIdx]) {
      if (usedReceivers[rIdx]) continue;
      usedReceivers[rIdx] = true;
      chosenReceiver[gIdx] = rIdx;
      if (backtrack(step + 1)) return true;
      usedReceivers[rIdx] = false;
      chosenReceiver[gIdx] = -1;
    }
    return false;
  }

  const solved = backtrack(0);
  if (!solved) {
    throw new Error(
      "Could not find a valid Secret Santa pairing with the current avoid-pairing rules. Please relax one exclusion and try again."
    );
  }

  return candidates.map((giver, idx) => ({
    giver_id: giver.id,
    receiver_id: candidates[chosenReceiver[idx]].id,
  }));
}
