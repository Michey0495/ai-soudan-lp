import assert from "node:assert/strict";
import { test } from "node:test";
import nodemailer from "nodemailer";
import {
  buildNotifyMail,
  isAllowedOrigin,
  parseConsult,
  processConsult,
  readMailConfig,
  type MailTransport,
} from "./consult.js";

const validBody = {
  alias: "製造業A社 Bさん",
  email: "applicant@example.com",
  slots: [{ date: "2026-12-25", hour: 14 }],
  message: "相談内容の本文",
  agreement: true,
  website: "",
};

// JSTでは2026-12-23の正午
const NOW = new Date("2026-12-23T03:00:00Z");

const env = {
  SMTP_HOST: "smtp.example.com",
  SMTP_USER: "user",
  SMTP_PASS: "dummy",
  MAIL_FROM: "from@example.com",
  NOTIFY_EMAIL: "owner@example.com",
};

type SentMail = {
  to: { address: string }[];
  replyTo: { address: string }[];
  subject: string;
  text: string;
};

function recordingTransport() {
  const json = nodemailer.createTransport({ jsonTransport: true });
  let sent: SentMail[] = [];
  const transport: MailTransport = {
    sendMail: async (options) => {
      const info = await json.sendMail(options);
      sent = [...sent, JSON.parse(String(info.message)) as SentMail];
      return info;
    },
  };
  return { transport, getSent: () => sent };
}

test("正常な入力が通る", () => {
  assert.ok(parseConsult(validBody, NOW));
});

test("不正な入力は400になる", async () => {
  const invalidBodies = [
    { ...validBody, email: "invalid" },
    { ...validBody, slots: [] },
    { ...validBody, agreement: false },
    { ...validBody, alias: "a\r\nBcc: x@example.com" },
    { ...validBody, slots: [{ date: "2026-02-30", hour: 14 }] },
    { ...validBody, slots: [{ date: "2026-12-25", hour: 21 }] },
    null,
  ];
  for (const body of invalidBodies) {
    const { transport, getSent } = recordingTransport();
    const result = await processConsult(body, env, () => transport, NOW);
    assert.deepEqual(result, { status: 400, body: { error: "invalid_input" } });
    assert.equal(getSent().length, 0);
  }
});

const withSlots = (...dates: string[]) => ({ ...validBody, slots: dates.map((date) => ({ date, hour: 14 })) });

test("同じ日付と時刻の重複は不正", () => {
  assert.equal(parseConsult(withSlots("2026-12-25", "2026-12-25"), NOW), null);
  const sameDay = { ...validBody, slots: [14, 15].map((hour) => ({ date: "2026-12-25", hour })) };
  assert.ok(parseConsult(sameDay, NOW));
});

test("今日から90日先までを受け付ける", () => {
  assert.equal(parseConsult(withSlots("2026-12-22"), NOW), null);
  assert.ok(parseConsult(withSlots("2026-12-23"), NOW));
  assert.ok(parseConsult(withSlots("2027-03-23"), NOW));
  assert.equal(parseConsult(withSlots("2027-03-24"), NOW), null);
});

test("今日の判定はJSTで行う", () => {
  const afterMidnightJst = new Date("2026-12-23T15:30:00Z");
  assert.equal(parseConsult(withSlots("2026-12-23"), afterMidnightJst), null);
  assert.ok(parseConsult(withSlots("2026-12-24"), afterMidnightJst));
});

test("ハニーポットに値があると送信しない", async () => {
  const { transport, getSent } = recordingTransport();
  const result = await processConsult({ ...validBody, website: "spam" }, env, () => transport, NOW);
  assert.equal(result.status, 200);
  assert.equal(getSent().length, 0);
});

test("環境変数が無いと未設定になる", async () => {
  for (const key of Object.keys(env)) {
    assert.equal(readMailConfig({ ...env, [key]: "" }), null);
  }
  const { transport, getSent } = recordingTransport();
  const result = await processConsult(validBody, {}, () => transport, NOW);
  assert.deepEqual(result, { status: 503, body: { error: "not_configured" } });
  assert.equal(getSent().length, 0);
});

test("件名に改行が入らない", () => {
  const config = readMailConfig(env);
  const input = parseConsult(validBody, NOW);
  assert.ok(config && input);
  const mail = buildNotifyMail({ ...input, alias: "A\r\nB" }, config, new Date());
  assert.doesNotMatch(String(mail.subject), /[\r\n]/);
});

test("運営あての通知1通だけを送る", async () => {
  const { transport, getSent } = recordingTransport();
  const result = await processConsult(validBody, env, () => transport, NOW);
  assert.equal(result.status, 200);
  assert.equal(getSent().length, 1);

  const [notify] = getSent();
  assert.equal(notify.to[0].address, "owner@example.com");
  assert.equal(notify.replyTo[0].address, "applicant@example.com");
  assert.equal(notify.subject, "【AIの相談所】無料相談の申込（製造業A社 Bさん）");
  assert.match(notify.text, /第1希望: 2026年12月25日（金）14:00/);
  assert.match(notify.text, /相談内容の本文/);
  assert.match(notify.text, /受付日時: .*（JST）/);
  assert.match(notify.text, /AIの相談所（運営: EZOAI）/);
});

test("通知の送信が失敗したら502になる", async (t) => {
  t.mock.method(console, "error", () => {});
  const transport: MailTransport = {
    sendMail: async () => {
      throw new Error("boom");
    },
  };
  const result = await processConsult(validBody, env, () => transport, NOW);
  assert.deepEqual(result, { status: 502, body: { error: "send_failed" } });
});

test("許可したOriginだけ通す", () => {
  assert.equal(isAllowedOrigin("https://ai-soudan.jp", {}), true);
  assert.equal(isAllowedOrigin("https://evil.example.com", {}), false);
  assert.equal(isAllowedOrigin(undefined, {}), false);
  assert.equal(isAllowedOrigin("https://p.vercel.app", { VERCEL_URL: "p.vercel.app" }), true);
});
