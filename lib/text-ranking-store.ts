/**
 * Where a reader's order of editions lives while a page is open (#60).
 * A guest's order is kept in this browser. An account's order is kept in this page only, under that
 * account, so nobody else who uses the browser ever inherits it.
 */
import { parseRanking, rankEdition, rankingKey, type TextKind } from "./text-ranking";

export type RankingSlot = { kind: TextKind; category: string; project?: string; /** A guest's choice for one book, made before orders existed. */ earlierKey?: string | null };
/** load and save can be repeated. changed: saved elsewhere since. account and access need a fresh page. */
export type RankingProblem = "load" | "save" | "changed" | "account" | "access";
export type RankingReply = { status: number; body: unknown };
type Send = (method: "GET" | "PUT", path: string, body?: object) => Promise<RankingReply>;
type Change = { rank: number; edition: string | null };
type Row = { slot: RankingSlot; saved: string[]; revision: number; changes: Change[]; sending: boolean; problem?: RankingProblem };
type Project = { state: "loading" | "ready" | "failed"; problem?: RankingProblem };

const route = "/api/account/text-rankings";
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
const revisionOf = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : null;

export function createRankingStore({ send, storage, announce }: { send: Send; storage: () => Pick<Storage, "getItem" | "setItem">; announce: () => void }) {
  /** Undefined until the page has said who is reading. */
  let account: string | null | undefined;
  /** Changes with the account, so an answer meant for the last one is dropped. */
  let generation = 0;
  const wanted = new Set<string>(), projects = new Map<string, Project>(), rows = new Map<string, Row>();
  /** Only for a guest whose browser refuses storage. */
  const held = new Map<string, string>();

  const keyOf = (slot: RankingSlot) => rankingKey(slot.kind, slot.category, slot.project);
  const shown = (row: Row) => row.changes.reduce((list, change) => rankEdition(list, change.rank, change.edition), row.saved);
  function guestText(key: string) {
    const kept = held.get(key);
    if (kept !== undefined) return kept;
    try { return storage().getItem(key); } catch { return null; }
  }
  function guestRanking(slot: RankingSlot): string[] {
    const own = guestText(keyOf(slot));
    if (own !== null) { try { return parseRanking(JSON.parse(own)) ?? []; } catch { return []; } }
    const earlier = slot.earlierKey ? guestText(slot.earlierKey) : null;
    return parseRanking([earlier]) ?? [];
  }
  function keepForGuest(slot: RankingSlot, changes: Change[]) {
    const key = keyOf(slot), text = JSON.stringify(changes.reduce((list, change) => rankEdition(list, change.rank, change.edition), guestRanking(slot)));
    try { storage().setItem(key, text); held.delete(key); } catch { held.set(key, text); }
  }
  function rowOf(slot: RankingSlot) {
    const key = keyOf(slot);
    let row = rows.get(key);
    if (!row) rows.set(key, row = { slot, saved: [], revision: 0, changes: [], sending: false });
    return row;
  }
  /** Who is signed in is no longer who this page was opened for ("account"), or they lost the project ("access"). */
  function forget(project: string, problem: "account" | "access") {
    for (const name of problem === "account" ? [...projects.keys()] : [project]) projects.set(name, { state: "failed", problem });
    for (const [key, row] of rows) if (problem === "account" || (row.slot.project ?? "") === project) rows.delete(key);
  }

  async function load(project: string) {
    if (!account || projects.get(project)?.state === "loading" || projects.get(project)?.state === "ready") return;
    const mine = generation, state: Project = { state: "loading" };
    projects.set(project, state);
    const reply = await send("GET", route + (project ? `?project=${encodeURIComponent(project)}` : "")).catch(() => null);
    if (mine !== generation || projects.get(project) !== state) return;
    const body = record(reply?.body);
    if (reply?.status === 401 || (reply?.status === 200 && body.account !== account)) forget(project, "account");
    else if (reply?.status === 404) forget(project, "access");
    else if (reply?.status !== 200 || !Array.isArray(body.rankings)) { state.state = "failed"; state.problem = "load"; }
    else {
      state.state = "ready";
      for (const value of body.rankings) {
        const item = record(value), editions = parseRanking(item.editions), revision = revisionOf(item.revision);
        if (!editions || revision === null || typeof item.category !== "string" || (item.kind !== "translation" && item.kind !== "original")) continue;
        Object.assign(rowOf({ kind: item.kind, category: item.category, project: project || undefined }), { saved: editions, revision });
      }
      for (const row of rows.values()) if ((row.slot.project ?? "") === project) void save(row);
    }
    announce();
  }

  /** One save at a time for each order. What was chosen meanwhile goes next, on top of the saved revision. */
  async function save(row: Row) {
    if (row.sending || !row.changes.length || !account) return;
    const project = row.slot.project ?? "", mine = generation;
    if (projects.get(project)?.state !== "ready") return void load(project);
    const editions = shown(row), count = row.changes.length;
    row.sending = true;
    row.problem = undefined;
    const reply = await send("PUT", route, { account, project: project || null, category: row.slot.category, kind: row.slot.kind, editions, revision: row.revision }).catch(() => null);
    if (mine !== generation || rows.get(keyOf(row.slot)) !== row) return;
    row.sending = false;
    const body = record(reply?.body), revision = revisionOf(body.revision), current = parseRanking(body.editions);
    if (reply?.status === 200 && revision !== null) {
      row.saved = editions; row.revision = revision; row.changes.splice(0, count);
      if (row.changes.length) void save(row);
    } else if (reply?.status === 409 && revision !== null && current) {
      // Saved somewhere else since. That order is newer than what this page knew, so it stays.
      row.saved = current; row.revision = revision; row.changes = []; row.problem = "changed";
    } else if (reply?.status === 401 || reply?.status === 409) forget(project, "account");
    else if (reply?.status === 404) forget(project, "access");
    else row.problem = "save";
    announce();
  }

  return {
    /** Null is a guest. Call it again whenever the page learns who is reading. */
    setAccount(next: string | null) {
      if (next === account) return;
      const waiting = account === undefined ? [...rows.values()] : [];
      account = next;
      generation++;
      projects.clear();
      rows.clear();
      for (const { slot, changes } of waiting) if (next) rowOf(slot).changes = changes; else if (changes.length) keepForGuest(slot, changes);
      for (const project of wanted) void load(project);
      announce();
    },
    want(project = "") { wanted.add(project); void load(project); },
    read(slot: RankingSlot): string[] {
      if (account === null) return guestRanking(slot);
      const row = rows.get(keyOf(slot));
      return row ? shown(row) : [];
    },
    choose(slot: RankingSlot, rank: number, edition: string | null) {
      if (account === null) keepForGuest(slot, [{ rank, edition }]);
      else {
        const blocked = projects.get(slot.project ?? "")?.problem;
        if (blocked === "account" || blocked === "access") return;
        const row = rowOf(slot);
        row.changes.push({ rank, edition });
        void save(row);
      }
      announce();
    },
    problem(slots: readonly RankingSlot[]): RankingProblem | null {
      for (const slot of slots) {
        const found = projects.get(slot.project ?? "")?.problem ?? rows.get(keyOf(slot))?.problem;
        if (found) return found;
      }
      return null;
    },
    retry(slots: readonly RankingSlot[]) {
      for (const slot of slots) {
        const row = rows.get(keyOf(slot));
        if (row?.problem === "save") void save(row);
        if (projects.get(slot.project ?? "")?.problem === "load") void load(slot.project ?? "");
      }
      announce();
    },
  };
}
