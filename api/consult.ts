import type { VercelRequest, VercelResponse } from "@vercel/node";
import nodemailer from "nodemailer";
import { isAllowedOrigin, processConsult, type MailConfig } from "./_lib/consult.js";

// 関数の実行時間切れより先に、送信失敗として応答を返すための上限
const SMTP_TIMEOUT_MS = 8000;

function createSmtpTransport(config: MailConfig) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
}

// Vercelのreq.bodyは、壊れたJSONだと参照した時点で例外になる
function readBody(req: VercelRequest): unknown {
  try {
    return req.body;
  } catch {
    return null;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  if (!isAllowedOrigin(req.headers.origin, process.env)) {
    return res.status(403).json({ error: "forbidden_origin" });
  }

  const result = await processConsult(readBody(req), process.env, createSmtpTransport);
  return res.status(result.status).json(result.body);
}
