import test from "node:test";
import assert from "node:assert/strict";
import {
  generateRoomCode,
  generateSecretSantaPairings,
  maskEmail,
} from "./secret-santa.ts";
import {
  decryptAssignment,
  encryptAssignment,
  hashGiverId,
} from "./crypto-assignments.ts";

test("generateSecretSantaPairings assigns everyone exactly once with no self-matches", () => {
  const candidates = [
    { id: "1", name: "Alice", email: "alice@example.com" },
    { id: "2", name: "Bob", email: "bob@example.com" },
    { id: "3", name: "Charlie", email: "charlie@example.com" },
    { id: "4", name: "Diana", email: "diana@example.com" },
  ];

  const pairings = generateSecretSantaPairings(candidates);
  assert.equal(pairings.length, candidates.length);

  const receivers = new Set<string>();
  for (const pair of pairings) {
    assert.notEqual(pair.giver_id, pair.receiver_id);
    receivers.add(pair.receiver_id);
  }
  assert.equal(receivers.size, candidates.length);
});

test("generateSecretSantaPairings respects avoid_email constraints", () => {
  const candidates = [
    {
      id: "1",
      name: "Alice",
      email: "alice@example.com",
      avoid_email: "bob@example.com",
    },
    {
      id: "2",
      name: "Bob",
      email: "bob@example.com",
      avoid_email: "alice@example.com",
    },
    {
      id: "3",
      name: "Charlie",
      email: "charlie@example.com",
      avoid_email: "diana@example.com",
    },
    {
      id: "4",
      name: "Diana",
      email: "diana@example.com",
      avoid_email: "charlie@example.com",
    },
  ];

  for (let run = 0; run < 20; run++) {
    const pairings = generateSecretSantaPairings(candidates);
    const map = new Map(pairings.map((p) => [p.giver_id, p.receiver_id]));
    assert.notEqual(map.get("1"), "2");
    assert.notEqual(map.get("2"), "1");
    assert.notEqual(map.get("3"), "4");
    assert.notEqual(map.get("4"), "3");
  }
});

test("generateSecretSantaPairings rejects fewer than 3 participants", () => {
  assert.throws(() =>
    generateSecretSantaPairings([
      { id: "1", name: "Alice", email: "alice@example.com" },
      { id: "2", name: "Bob", email: "bob@example.com" },
    ])
  );
});

test("maskEmail hides local characters while preserving domain", () => {
  assert.equal(maskEmail("alice@gmail.com"), "al***@gmail.com");
  assert.equal(maskEmail("a@gmail.com"), "a***@gmail.com");
});

test("generateRoomCode returns 6-char uppercase code", () => {
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.match(code, /^[A-Z2-9]{6}$/);
});

test("hashGiverId and encryptAssignment hide IDs and round-trip cleanly", () => {
  process.env.ASSIGNMENT_ENCRYPTION_KEY = "test-secret-key-for-unit-tests";
  const hash1 = hashGiverId("room-1", "giver-uuid-123");
  const hash2 = hashGiverId("room-1", "giver-uuid-123");
  const hashOther = hashGiverId("room-1", "giver-uuid-456");

  assert.equal(hash1, hash2);
  assert.notEqual(hash1, hashOther);
  assert.equal(hash1.length, 64);

  const encrypted = encryptAssignment("giver-uuid-123", "receiver-uuid-999");
  assert.equal(encrypted.includes("giver-uuid-123"), false);
  assert.equal(encrypted.includes("receiver-uuid-999"), false);

  const decrypted = decryptAssignment(encrypted);
  assert.deepEqual(decrypted, {
    giver_id: "giver-uuid-123",
    receiver_id: "receiver-uuid-999",
  });
});
