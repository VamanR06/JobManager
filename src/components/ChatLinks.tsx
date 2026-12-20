"use client";

import { useState } from "react";
import type { JobChat } from "@/lib/chats";

const inputCls =
  "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900";

/**
 * The job's ChatGPT threads (fit, tailoring, …): one click opens each. NotchMan links the chats it starts from a
 * job; any other chat can be pasted in here.
 */
export default function ChatLinks({ jobId, initial }: { jobId: number; initial: JobChat[] }) {
  const [chats, setChats] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function send(method: string, body?: unknown, query = "") {
    setError(null);
    const res = await fetch(`/api/jobs/${jobId}/chats${query}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Couldn't save");
      return false;
    }
    setChats(data as JobChat[]);
    return true;
  }

  async function add() {
    if (await send("POST", { url, title })) {
      setUrl("");
      setTitle("");
      setAdding(false);
    }
  }

  async function rename(chat: JobChat) {
    const next = prompt("Name this thread", chat.title);
    if (next !== null && next.trim() !== chat.title) await send("PATCH", { chat_id: chat.id, title: next });
  }

  async function remove(chat: JobChat) {
    if (!confirm(`Unlink "${label(chat)}" from this job? The chat stays in ChatGPT.`)) return;
    await send("DELETE", undefined, `?chat_id=${chat.id}`);
  }

  return (
    <section className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold">Chats</span>
      {chats.map((chat) => (
        <span
          key={chat.id}
          className="group inline-flex items-center gap-1 rounded-full border border-zinc-200 py-0.5 pl-3 pr-1.5 dark:border-zinc-700"
        >
          <a href={chat.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline dark:text-blue-400" title={chat.url}>
            {label(chat)} ↗
          </a>
          <button onClick={() => rename(chat)} title="Rename" className="hidden px-0.5 text-xs text-zinc-400 hover:text-zinc-600 group-hover:inline">
            ✎
          </button>
          <button onClick={() => remove(chat)} title="Unlink from this job" className="hidden px-0.5 text-xs text-zinc-400 hover:text-red-600 group-hover:inline">
            ✕
          </button>
        </span>
      ))}
      {!chats.length && !adding && <span className="text-xs text-zinc-400">None linked yet.</span>}
      {adding ? (
        <span className="flex flex-wrap items-center gap-2">
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && url.trim() && add()}
            placeholder="https://chatgpt.com/c/…"
            className={`${inputCls} w-64`}
          />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && url.trim() && add()}
            placeholder="Name (e.g. Fit)"
            className={`${inputCls} w-32`}
          />
          <button
            onClick={add}
            disabled={!url.trim()}
            className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Link
          </button>
          <button onClick={() => { setAdding(false); setError(null); }} className="text-xs text-zinc-500 hover:underline">
            Cancel
          </button>
        </span>
      ) : (
        <button onClick={() => setAdding(true)} className="text-xs text-zinc-500 hover:underline">
          + Link a chat
        </button>
      )}
      {error && <span className="w-full text-xs text-red-600 dark:text-red-400">{error}</span>}
    </section>
  );
}

function label(chat: JobChat) {
  return chat.title || (chat.url.includes("claude.ai") ? "Claude chat" : "ChatGPT chat");
}
