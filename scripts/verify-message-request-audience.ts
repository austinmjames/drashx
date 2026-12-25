// Claude (#272): exhaustive synthetic checks of the message-request audience truth table.
import { MESSAGE_AUDIENCES, messageRequestDecision, type MessageRequestFacts } from "../lib/message-request-audience";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const base: MessageRequestFacts = {
  senderSignedIn: true, senderId: "synthetic-sender", recipientId: "synthetic-recipient", recipientAudience: "public",
  senderFollowsRecipient: false, recipientFollowsSender: false, mutualFollow: false, senderBlockedRecipient: false, recipientBlockedSender: false,
};
const decide = (patch: Partial<MessageRequestFacts>) => messageRequestDecision({ ...base, ...patch });
const rel = (s: boolean, r: boolean) => ({ senderFollowsRecipient: s, recipientFollowsSender: r, mutualFollow: s && r });

// Exhaustive: every valid combination against an independent oracle.
let cases = 0;
const bools = [false, true];
for (const audience of [...MESSAGE_AUDIENCES, undefined, null] as const)
for (const signedIn of bools) for (const s of bools) for (const r of bools) for (const sb of bools) for (const rb of bools) {
  const mode = audience ?? "off";
  const mutual = s && r;
  const expected = !signedIn ? "not-signed-in" : (sb || rb) ? "blocked" :
    mode === "public" ? "allowed" : mode === "friends" ? (mutual ? "allowed" : "not-mutual") : mode === "followers" ? (s ? "allowed" : "not-following") : "recipient-off";
  const got = messageRequestDecision({ ...base, recipientAudience: audience, senderSignedIn: signedIn, ...rel(s, r), senderBlockedRecipient: sb, recipientBlockedSender: rb });
  assert(got.reason === expected && got.allowed === (expected === "allowed"), `table: ${mode} signedIn=${signedIn} s=${s} r=${r} sb=${sb} rb=${rb} gave ${got.reason}`);
  cases++;
}
assert(cases === 6 * 32, "all combinations were exercised");

// Named semantics from the ticket.
assert(decide({ recipientAudience: undefined }).reason === "recipient-off", "default is off");
assert(decide({ recipientAudience: "off", ...rel(true, true) }).reason === "recipient-off", "off blocks even mutual friends");
assert(decide({ recipientAudience: "friends", ...rel(true, false) }).reason === "not-mutual", "friends needs both follows");
assert(decide({ recipientAudience: "friends", ...rel(false, true) }).reason === "not-mutual", "the recipient following the sender is not enough for friends");
assert(decide({ recipientAudience: "friends", ...rel(true, true) }).allowed, "mutual follow can message friends");
assert(decide({ recipientAudience: "followers", ...rel(true, false) }).allowed, "followers: the sender follows the recipient");
assert(decide({ recipientAudience: "followers", ...rel(false, true) }).reason === "not-following", "followers: the reverse direction does not count");
assert(decide({ recipientAudience: "public", senderSignedIn: false }).reason === "not-signed-in", "public still needs sign-in");
assert(decide({ recipientAudience: "public", senderBlockedRecipient: true }).reason === "blocked", "the sender's own block also stops it");
assert(decide({ recipientAudience: "public", recipientBlockedSender: true, ...rel(true, true) }).reason === "blocked", "the recipient's block beats mutual follows");
assert(decide({ recipientId: base.senderId, recipientAudience: "public" }).reason === "self", "no messaging yourself");

// Fail closed on anything wrong, unknown or contradictory.
const bad: Partial<MessageRequestFacts>[] = [
  { senderSignedIn: "true" }, { senderSignedIn: undefined }, { senderSignedIn: 1 }, { senderFollowsRecipient: undefined }, { recipientFollowsSender: null },
  { mutualFollow: "yes" }, { senderBlockedRecipient: undefined }, { recipientBlockedSender: undefined }, { recipientBlockedSender: 0 },
  { senderId: "" }, { senderId: "  " }, { senderId: 7 }, { senderId: null }, { recipientId: undefined }, { recipientId: {} },
  { recipientAudience: "everyone" }, { recipientAudience: "PUBLIC" }, { recipientAudience: 3 }, { recipientAudience: true },
  { mutualFollow: true }, { ...rel(true, true), mutualFollow: false }, { senderFollowsRecipient: true, recipientFollowsSender: false, mutualFollow: true },
];
for (const patch of bad) {
  const got = decide(patch);
  assert(!got.allowed && got.reason === "invalid-facts", `fails closed on ${JSON.stringify(patch)}`);
}
// Missing block facts never default to "not blocked", even for a public profile.
assert(!messageRequestDecision({ ...base, senderBlockedRecipient: undefined }).allowed, "unknown block state is a denial");
assert(!messageRequestDecision(undefined as never).allowed && !messageRequestDecision(null as never).allowed && !messageRequestDecision({} as never).allowed, "missing input is a denial");
// A block never reads as invalid-facts when the facts are fine, and invalid facts win over a block.
assert(decide({ recipientBlockedSender: true }).reason === "blocked", "a clean blocked case says blocked");
assert(decide({ recipientBlockedSender: true, mutualFollow: true }).reason === "invalid-facts", "contradictions are reported first");

// The answer carries no identity, and the function neither mutates nor depends on call order.
const frozen = Object.freeze({ ...base, ...rel(true, true), recipientAudience: "friends" });
const first = messageRequestDecision(frozen);
assert(JSON.stringify(first) === '{"allowed":true,"reason":"allowed"}' && JSON.stringify(messageRequestDecision(frozen)) === JSON.stringify(first), "deterministic and frozen-safe");
assert(!JSON.stringify(decide({ senderId: "SECRET-A", recipientId: "SECRET-B", recipientAudience: "off" })).includes("SECRET"), "no identities in the result");
console.log("message request audience checks passed");
