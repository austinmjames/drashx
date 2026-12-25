"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { conversationId, isAudience, messageError, MESSAGE_MAX, REPORT_REASONS } from "@/lib/direct-messages";
import { usernameShape } from "@/lib/username-status";

type Result = { ok?: true; id?: string; error?: string };
const failed = { error: "That did not work. Refresh and try again." };
async function call(name: string, args: Record<string, unknown>) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { data: null, error: { code: "signed-out" } };
  return supabase.rpc(name, args);
}
const text = (body: unknown) => typeof body === "string" && body.trim() && body.length <= MESSAGE_MAX * 2 ? body : null;

export async function setMessageAudience(audience: string): Promise<Result> {
  if (!isAudience(audience)) return failed;
  const { error } = await call("set_message_audience", { p_audience: audience });
  if (error) return failed;
  revalidatePath("/messages"); revalidatePath("/settings");
  return { ok: true };
}
export async function startMessageRequest(handle: string, body: string): Promise<Result> {
  if (typeof handle !== "string" || !usernameShape.test(handle)) return failed;
  if (!text(body)) return { error: messageError("22023") };
  const { data, error } = await call("start_message_request", { p_handle: handle, p_body: body });
  const id = conversationId(data);
  return error || !id ? { error: messageError(error?.code) } : { ok: true, id };
}
export async function sendDirectMessage(conversation: string, body: string): Promise<Result> {
  if (!conversationId(conversation)) return failed;
  if (!text(body)) return { error: messageError("22023") };
  const { error } = await call("send_direct_message", { p_conversation: conversation, p_body: body });
  return error ? { error: messageError(error.code) } : { ok: true };
}
export async function answerMessageRequest(conversation: string, accept: boolean): Promise<Result> {
  if (!conversationId(conversation) || typeof accept !== "boolean") return failed;
  const { error } = await call("answer_message_request", { p_conversation: conversation, p_accept: accept });
  if (error) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}
export async function markConversationRead(conversation: string, message: number): Promise<Result> {
  if (!conversationId(conversation) || !Number.isSafeInteger(message)) return failed;
  const { data, error } = await call("mark_conversation_read", { p_conversation: conversation, p_message: message });
  if (error || data !== true) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}
export async function setConversationMuted(conversation: string, muted: boolean): Promise<Result> {
  if (!conversationId(conversation) || typeof muted !== "boolean") return failed;
  const { error } = await call("set_conversation_muted", { p_conversation: conversation, p_muted: muted });
  if (error) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}
export async function blockConversation(conversation: string): Promise<Result> {
  if (!conversationId(conversation)) return failed;
  const { error } = await call("block_conversation", { p_conversation: conversation });
  if (error) return failed;
  revalidatePath("/", "layout");
  return { ok: true };
}
export async function reportDirectMessage(message: number, reason: string): Promise<Result> {
  if (!Number.isSafeInteger(message) || !REPORT_REASONS.some(item => item.value === reason)) return failed;
  const { error } = await call("report_direct_message", { p_message: message, p_reason: reason });
  return error ? failed : { ok: true };
}
