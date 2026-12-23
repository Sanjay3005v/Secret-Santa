import crypto from "crypto";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.ASSIGNMENT_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY;

  if (!secret) {
    throw new Error(
      "Missing ASSIGNMENT_ENCRYPTION_KEY or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY for assignment encryption."
    );
  }

  return crypto.createHash("sha256").update(secret).digest();
}

/**
 * Deterministic HMAC-SHA256 hash of (roomId, giverId) so the `assignments`
 * table in Supabase never stores plaintext giver_id values.
 */
export function hashGiverId(roomId: string, giverId: string): string {
  const key = getEncryptionKey();
  return crypto
    .createHmac("sha256", key)
    .update(`${roomId}:${giverId}`)
    .digest("hex");
}

/**
 * Encrypts { giver_id, receiver_id } with AES-256-GCM so even anyone
 * inspecting the Supabase `assignments` table cannot read who got whom.
 */
export function encryptAssignment(
  giverId: string,
  receiverId: string
): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const plaintext = JSON.stringify({
    giver_id: giverId,
    receiver_id: receiverId,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}.${authTag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptAssignment(encryptedPayload: string): {
  giver_id: string;
  receiver_id: string;
} {
  const parts = encryptedPayload.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted assignment payload.");
  }

  const [ivHex, authTagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]).toString("utf8");

  return JSON.parse(decrypted) as { giver_id: string; receiver_id: string };
}
