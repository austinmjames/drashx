// Claude (#272): pure audience truth table for private message requests.
// Takes explicit relationship facts and answers one question: may this sender start a request?
// It reads no database, sends nothing, stores nothing and has no UI. Anything missing, malformed,
// contradictory or unknown fails closed. Rollout stays held until follow (#70), block (#69) and
// consent/abuse controls ship; this is only the decision rule those layers must agree on.

export const MESSAGE_AUDIENCES = ["off", "friends", "followers", "public"] as const;
export type MessageAudience = (typeof MESSAGE_AUDIENCES)[number];

export type MessageRequestFacts = {
  // Is the sender a signed-in account? Anonymous visitors never message.
  senderSignedIn: unknown;
  senderId: unknown;
  recipientId: unknown;
  // The recipient's stored choice. Missing (undefined or null) means the default, "off".
  recipientAudience: unknown;
  senderFollowsRecipient: unknown;
  recipientFollowsSender: unknown;
  // Mutual follow as reported by the follow system; must agree with the two directions above.
  mutualFollow: unknown;
  // Either direction of a block, reported separately so neither can be forgotten.
  senderBlockedRecipient: unknown;
  recipientBlockedSender: unknown;
};

export type MessageRequestReason =
  | "allowed"
  | "invalid-facts"
  | "not-signed-in"
  | "self"
  | "blocked"
  | "recipient-off"
  | "not-mutual"
  | "not-following";

export type MessageRequestDecision = { allowed: boolean; reason: MessageRequestReason };

const deny = (reason: MessageRequestReason): MessageRequestDecision => ({ allowed: false, reason });
const identity = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

export function messageRequestDecision(facts: MessageRequestFacts): MessageRequestDecision {
  const flags = [facts?.senderSignedIn, facts?.senderFollowsRecipient, facts?.recipientFollowsSender, facts?.mutualFollow, facts?.senderBlockedRecipient, facts?.recipientBlockedSender];
  const audience = facts?.recipientAudience ?? "off";
  if (
    flags.some(flag => typeof flag !== "boolean") ||
    !identity(facts.senderId) || !identity(facts.recipientId) ||
    !MESSAGE_AUDIENCES.includes(audience as MessageAudience) ||
    // A mutual follow without both follows (or the reverse) is a contradiction, not a guess.
    facts.mutualFollow !== (facts.senderFollowsRecipient === true && facts.recipientFollowsSender === true)
  ) return deny("invalid-facts");
  if (facts.senderSignedIn !== true) return deny("not-signed-in");
  if (facts.senderId === facts.recipientId) return deny("self");
  // A block in either direction beats every audience, including public.
  if (facts.senderBlockedRecipient === true || facts.recipientBlockedSender === true) return deny("blocked");
  switch (audience as MessageAudience) {
    case "public": return { allowed: true, reason: "allowed" };
    case "friends": return facts.mutualFollow === true ? { allowed: true, reason: "allowed" } : deny("not-mutual");
    case "followers": return facts.senderFollowsRecipient === true ? { allowed: true, reason: "allowed" } : deny("not-following");
    default: return deny("recipient-off");
  }
}
