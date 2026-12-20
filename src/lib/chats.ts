import { getDb } from "./db";

/** A chat thread about a job (a ChatGPT chat on its fit, tailoring the resume, …), kept so it opens in one click. */
export interface JobChat {
  id: number;
  job_id: number;
  url: string;
  title: string;
  created_at: string;
}

const CHAT_HOSTS = ["chatgpt.com", "chat.openai.com", "claude.ai"];

/**
 * The link as stored, or null if it isn't a chat on ChatGPT or Claude. Only https links on those sites are
 * kept, since the job page renders them as links. Query and fragment are dropped (they're UI state, not the chat).
 */
export function normalizeChatUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (!CHAT_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return null;
  if (url.pathname === "/" || url.pathname === "") return null;
  return `https://${host}${url.pathname.replace(/\/+$/, "")}`;
}

export function listChats(jobId: number): JobChat[] {
  return getDb().prepare("SELECT * FROM job_chats WHERE job_id = ? ORDER BY created_at, id").all(jobId) as JobChat[];
}

/** Every job's chats, by job id (for the jobs list). */
export function chatsByJob(): Map<number, JobChat[]> {
  const rows = getDb().prepare("SELECT * FROM job_chats ORDER BY created_at, id").all() as JobChat[];
  const map = new Map<number, JobChat[]>();
  for (const r of rows) map.set(r.job_id, [...(map.get(r.job_id) ?? []), r]);
  return map;
}

/**
 * Links a chat to a job. Linking the same chat again only updates its title (when one is given), so NotchMan
 * can report a chat more than once without duplicates.
 */
export function addChat(jobId: number, url: string, title?: string | null): JobChat {
  const clean = (title ?? "").trim().slice(0, 200);
  const db = getDb();
  db.prepare(
    `INSERT INTO job_chats (job_id, url, title) VALUES (?, ?, ?)
     ON CONFLICT (job_id, url) DO UPDATE SET title = CASE WHEN excluded.title <> '' THEN excluded.title ELSE title END`
  ).run(jobId, url, clean);
  return db.prepare("SELECT * FROM job_chats WHERE job_id = ? AND url = ?").get(jobId, url) as JobChat;
}

export function renameChat(jobId: number, chatId: number, title: string): boolean {
  return getDb().prepare("UPDATE job_chats SET title = ? WHERE id = ? AND job_id = ?").run(title.trim().slice(0, 200), chatId, jobId).changes > 0;
}

/** Unlinks the chat from the job (the chat itself stays in ChatGPT). */
export function removeChat(jobId: number, chatId: number): boolean {
  return getDb().prepare("DELETE FROM job_chats WHERE id = ? AND job_id = ?").run(chatId, jobId).changes > 0;
}
