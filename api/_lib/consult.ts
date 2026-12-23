import type { SendMailOptions, Transporter } from "nodemailer";
import { z } from "zod";

// CalendarPicker.tsx の選択できる開始時刻と揃える
const FIRST_HOUR = 8;
const LAST_HOUR = 20;
const MAX_SLOTS = 3;
const MAX_ALIAS_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_DAYS_AHEAD = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DEFAULT_SMTP_PORT = 465;
const IMPLICIT_TLS_PORT = 465;
const MAX_PORT = 65535;
const DEFAULT_ORIGINS = "https://ai-soudan.jp,https://www.ai-soudan.jp";
const DAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
const SIGNATURE = "AIの相談所（運営: EZOAI）";

const slotSchema = z.object({
  date: z.iso.date(),
  hour: z.number().int().min(FIRST_HOUR).max(LAST_HOUR),
});

const consultSchema = z.object({
  alias: z.string().max(MAX_ALIAS_LENGTH).regex(/^[^\r\n\u2028\u2029]*$/).default(""),
  email: z.email().max(MAX_EMAIL_LENGTH),
  slots: z.array(slotSchema).min(1).max(MAX_SLOTS),
  message: z.string().max(MAX_MESSAGE_LENGTH).default(""),
  agreement: z.literal(true),
  website: z.string().default(""),
});

export type ConsultInput = z.infer<typeof consultSchema>;
type Slot = ConsultInput["slots"][number];
type Env = Record<string, string | undefined>;

export type MailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  notifyTo: string;
};

export type MailTransport = Pick<Transporter, "sendMail">;

export type ConsultResult = {
  status: number;
  body: { ok: true } | { error: string };
};

// YYYY-MM-DDは辞書順が日付順と一致するため、文字列のまま比較する
const toJstDate = (time: number): string => new Date(time + JST_OFFSET_MS).toISOString().slice(0, 10);

function areValidSlots(slots: ConsultInput["slots"], now: Date): boolean {
  const earliest = toJstDate(now.getTime());
  const latest = toJstDate(now.getTime() + MAX_DAYS_AHEAD * DAY_MS);
  const uniqueCount = new Set(slots.map((slot) => `${slot.date} ${slot.hour}`)).size;
  return uniqueCount === slots.length && slots.every((slot) => slot.date >= earliest && slot.date <= latest);
}

export function parseConsult(body: unknown, now: Date = new Date()): ConsultInput | null {
  const parsed = consultSchema.safeParse(body);
  return parsed.success && areValidSlots(parsed.data.slots, now) ? parsed.data : null;
}

export function isAllowedOrigin(origin: string | undefined, env: Env): boolean {
  if (!origin) return false;
  const listed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(",").map((o) => o.trim());
  const preview = env.VERCEL_URL ? [`https://${env.VERCEL_URL}`] : [];
  return [...listed, ...preview].includes(origin);
}

export function readMailConfig(env: Env): MailConfig | null {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM, NOTIFY_EMAIL } = env;
  const port = Number(env.SMTP_PORT || DEFAULT_SMTP_PORT);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !MAIL_FROM || !NOTIFY_EMAIL) return null;
  if (!Number.isInteger(port) || port <= 0 || port > MAX_PORT) return null;

  return {
    host: SMTP_HOST,
    port,
    secure: port === IMPLICIT_TLS_PORT,
    user: SMTP_USER,
    pass: SMTP_PASS,
    from: MAIL_FROM,
    notifyTo: NOTIFY_EMAIL,
  };
}

// サーバー関数はフロントの src を同梱対象にしていないため、整形処理をこちらにも持つ
export function formatSlot(slot: Slot): string {
  const [year, month, day] = slot.date.split("-").map(Number);
  const label = DAY_LABELS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${year}年${month}月${day}日（${label}）${slot.hour}:00`;
}

function formatSlotList(slots: ConsultInput["slots"]): string {
  return slots.map((slot, index) => `第${index + 1}希望: ${formatSlot(slot)}`).join("\n");
}

function formatReceivedAt(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

const stripNewlines = (value: string): string => value.replace(/[\r\n\u2028\u2029]+/g, " ");

export function buildNotifyMail(input: ConsultInput, config: MailConfig, receivedAt: Date): SendMailOptions {
  const name = input.alias.trim() || "お名前未記入";
  return {
    from: config.from,
    to: config.notifyTo,
    replyTo: input.email,
    subject: stripNewlines(`【AIの相談所】無料相談の申込（${name}）`),
    text: [
      `お名前: ${name}`,
      `メール: ${input.email}`,
      "",
      "希望日時",
      formatSlotList(input.slots),
      "",
      "相談内容",
      input.message || "（未記入）",
      "",
      `受付日時: ${formatReceivedAt(receivedAt)}（JST）`,
      "",
      SIGNATURE,
    ].join("\n"),
  };
}

// 申込者の入力やSMTPの応答文がログに残らないよう、エラーの種類だけを出す
function logFailure(label: string, error: unknown): void {
  const kind = error instanceof Error ? error.name : "UnknownError";
  const code = (error as { code?: unknown } | null)?.code;
  console.error(label, kind, typeof code === "string" ? code : "");
}

export async function sendConsult(
  input: ConsultInput,
  config: MailConfig,
  transport: MailTransport,
  receivedAt: Date = new Date(),
): Promise<ConsultResult> {
  try {
    await transport.sendMail(buildNotifyMail(input, config, receivedAt));
  } catch (error) {
    logFailure("consult notify failed:", error);
    return { status: 502, body: { error: "send_failed" } };
  }

  return { status: 200, body: { ok: true } };
}

export async function processConsult(
  body: unknown,
  env: Env,
  createTransport: (config: MailConfig) => MailTransport,
  now: Date = new Date(),
): Promise<ConsultResult> {
  const input = parseConsult(body, now);
  if (!input) return { status: 400, body: { error: "invalid_input" } };
  if (input.website !== "") return { status: 200, body: { ok: true } };

  const config = readMailConfig(env);
  if (!config) return { status: 503, body: { error: "not_configured" } };

  return sendConsult(input, config, createTransport(config), now);
}
