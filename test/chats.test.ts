import "./setup-env";
import { test } from "node:test";
import assert from "node:assert/strict";
import { getDb } from "../src/lib/db";
import { createJob } from "../src/lib/queries";
import { addChat, chatsByJob, listChats, normalizeChatUrl, removeChat, renameChat } from "../src/lib/chats";

getDb();

test("only chat links on ChatGPT or Claude are kept, without query or fragment", () => {
  assert.equal(normalizeChatUrl("https://chatgpt.com/c/68a1b2c3-1111-2222-3333-444455556666?model=gpt"), "https://chatgpt.com/c/68a1b2c3-1111-2222-3333-444455556666");
  assert.equal(normalizeChatUrl(" https://chatgpt.com/g/g-p-abc123/c/68a1b2c3/ "), "https://chatgpt.com/g/g-p-abc123/c/68a1b2c3");
  assert.equal(normalizeChatUrl("https://claude.ai/chat/0b8a9e2e-0000-4000-8000-000000000000"), "https://claude.ai/chat/0b8a9e2e-0000-4000-8000-000000000000");
  assert.equal(normalizeChatUrl("http://chatgpt.com/c/abc"), null);
  assert.equal(normalizeChatUrl("https://chatgpt.com/"), null);
  assert.equal(normalizeChatUrl("https://evil.example/chatgpt.com/c/abc"), null);
  assert.equal(normalizeChatUrl("javascript:alert(1)"), null);
  assert.equal(normalizeChatUrl(42), null);
});

test("linking the same chat twice keeps one row and updates its title", () => {
  const job = createJob({ company: "Acme", title: "SWE Intern" });
  const url = "https://chatgpt.com/c/fit-1234abcd";
  addChat(job.id, url, "");
  addChat(job.id, url, "Fit");
  addChat(job.id, url, null); // a later report without a title keeps the name
  addChat(job.id, "https://chatgpt.com/c/tailor-5678efgh", "Tailoring");
  const chats = listChats(job.id);
  assert.deepEqual(chats.map((c) => [c.url, c.title]), [[url, "Fit"], ["https://chatgpt.com/c/tailor-5678efgh", "Tailoring"]]);
  assert.equal(chatsByJob().get(job.id)?.length, 2);

  assert.ok(renameChat(job.id, chats[0].id, "Fit check"));
  assert.equal(listChats(job.id)[0].title, "Fit check");

  const other = createJob({ company: "Other", title: "Role" });
  assert.equal(removeChat(other.id, chats[0].id), false, "a chat is only removed through its own job");
  assert.ok(removeChat(job.id, chats[0].id));
  assert.deepEqual(listChats(job.id).map((c) => c.title), ["Tailoring"]);

  getDb().prepare("DELETE FROM jobs WHERE id = ?").run(job.id);
  assert.deepEqual(listChats(job.id), [], "deleting the job drops its links");
});
