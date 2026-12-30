const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString, defineInt } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { cleanCompany, isAllowed, dayKey, createBriefing } = require("./briefing");

initializeApp();

const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");
const ALLOWED_EMAILS = defineString("ALLOWED_EMAILS", { description: "조회를 허용할 로그인 이메일 (쉼표로 구분)" });
const CLAUDE_MODEL = defineString("CLAUDE_MODEL", { default: "claude-sonnet-5-6" });
const USER_DAILY_LIMIT = defineInt("USER_DAILY_LIMIT", { default: 10 });
const TOTAL_DAILY_LIMIT = defineInt("TOTAL_DAILY_LIMIT", { default: 30 });

// 실패한 조회도 API 비용이 발생할 수 있어 횟수에 포함함.
async function takeQuota(uid) {
  const db = getFirestore();
  const ref = db.collection("briefing_usage").doc(dayKey());
  return db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() || {};
    const users = d.users || {};
    const mine = users[uid] || 0;
    const total = d.total || 0;
    if (mine >= USER_DAILY_LIMIT.value() || total >= TOTAL_DAILY_LIMIT.value()) return -1;
    tx.set(ref, { total: total + 1, users: { ...users, [uid]: mine + 1 } });
    return USER_DAILY_LIMIT.value() - mine - 1;
  });
}

exports.companyBriefing = onCall(
  {
    region: "asia-northeast3",
    cors: ["https://int-megaline.github.io"],
    secrets: [ANTHROPIC_API_KEY],
    timeoutSeconds: 300,
    memory: "256MiB",
    maxInstances: 2,
  },
  async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "로그인이 필요합니다.");
    if (!isAllowed(request.auth.token.email, ALLOWED_EMAILS.value())) {
      throw new HttpsError("permission-denied", "조회 권한이 없는 계정입니다.");
    }
    const company = cleanCompany(request.data && request.data.company);
    if (!company) throw new HttpsError("invalid-argument", "회사명을 60자 이내로 입력해주세요.");

    const remaining = await takeQuota(request.auth.uid);
    if (remaining < 0) throw new HttpsError("resource-exhausted", "오늘 조회 횟수를 모두 사용했습니다.");

    try {
      const briefing = await createBriefing({
        company,
        apiKey: ANTHROPIC_API_KEY.value().trim(),
        model: CLAUDE_MODEL.value(),
        today: dayKey(),
        signal: AbortSignal.timeout(280000),
      });
      return { briefing, remaining };
    } catch (e) {
      logger.error("briefing failed", { message: e.message, status: e.status });
      throw new HttpsError("unavailable", "브리핑 생성에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  }
);
