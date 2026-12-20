import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/queries";
import { addChat, listChats, normalizeChatUrl, removeChat, renameChat } from "@/lib/chats";

type Params = { params: Promise<{ id: string }> };

async function jobId(params: Params["params"]) {
  const id = Number((await params).id);
  return getJob(id) ? id : null;
}

/** The chat threads linked to this job. */
export async function GET(_req: NextRequest, { params }: Params) {
  const id = await jobId(params);
  if (id === null) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(listChats(id));
}

/** Body: { url, title? }. Links a ChatGPT (or Claude) chat to the job; linking it again just updates the title. */
export async function POST(req: NextRequest, { params }: Params) {
  const id = await jobId(params);
  if (id === null) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { url, title } = await req.json();
  const clean = normalizeChatUrl(url);
  if (!clean) return NextResponse.json({ error: "Paste a chatgpt.com (or claude.ai) chat link" }, { status: 400 });
  addChat(id, clean, typeof title === "string" ? title : null);
  return NextResponse.json(listChats(id), { status: 201 });
}

/** Body: { chat_id, title }. Renames a linked chat. */
export async function PATCH(req: NextRequest, { params }: Params) {
  const id = await jobId(params);
  if (id === null) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { chat_id, title } = await req.json();
  if (typeof title !== "string" || !renameChat(id, Number(chat_id), title)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(listChats(id));
}

/** ?chat_id=N. Unlinks a chat from the job (it stays in ChatGPT). */
export async function DELETE(req: NextRequest, { params }: Params) {
  const id = await jobId(params);
  if (id === null) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const chatId = Number(req.nextUrl.searchParams.get("chat_id"));
  if (!removeChat(id, chatId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(listChats(id));
}
