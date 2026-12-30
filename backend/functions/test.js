const test = require("node:test");
const assert = require("node:assert");
const { cleanCompany, isAllowed, dayKey, createBriefing } = require("./briefing");

const body = (sources) => JSON.stringify({ company: "HMM", overview: "o", org: { structure: "s", headcount: "h" }, offices: [], financials: [], news: [], people: [], checkpoints: [], sources });
const search = { type: "web_search_tool_result", content: [{ type: "web_search_result", url: "https://a.com/1", title: "A" }] };
const mock = (replies, sent = []) => async (_u, o) => { sent.push(JSON.parse(o.body)); return { ok: true, json: async () => replies.shift() }; };
const args = { company: "HMM", apiKey: "test", model: "m", today: "2026-12-30" };

test("입력 검증", () => {
  assert.equal(cleanCompany("  HMM\n<b> "), "HMM b");
  assert.equal(cleanCompany("x".repeat(61)), null);
  assert.equal(cleanCompany({}), null);
});
test("허용 목록이 비면 전원 차단", () => {
  assert.equal(isAllowed("a@b.com", ""), false);
  assert.equal(isAllowed(undefined, "a@b.com"), false);
  assert.equal(isAllowed("A@b.com", "x@y.z, a@B.com"), true);
});
test("날짜는 한국 시간", () => assert.equal(dayKey(new Date("2026-12-30T16:00:00Z")), "2026-12-31"));
test("이어받기와 지어낸 출처 제거", async () => {
  const sent = [];
  const d = await createBriefing({ ...args, fetchImpl: mock([
    { stop_reason: "pause_turn", content: [search] },
    { stop_reason: "end_turn", content: [{ type: "text", text: "검색함" }, { type: "text", text: body([{ title: "A", url: "https://a.com/1" }, { title: "가짜", url: "https://fake.com" }]) }] },
  ], sent) });
  assert.deepEqual(d.sources, [{ title: "A", url: "https://a.com/1" }]);
  assert.equal(sent[1].messages.length, 2);
});
test("검색 없는 답, 잘린 답, API 오류는 실패", async () => {
  await assert.rejects(createBriefing({ ...args, fetchImpl: mock([{ stop_reason: "end_turn", content: [{ type: "text", text: body([]) }] }]) }));
  await assert.rejects(createBriefing({ ...args, fetchImpl: mock([{ stop_reason: "max_tokens", content: [search] }]) }));
  await assert.rejects(createBriefing({ ...args, fetchImpl: async () => ({ ok: false, status: 401, text: async () => "x" }) }), { status: 401 });
});
