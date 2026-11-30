
import { createHmac, timingSafeEqual } from "crypto";

export const GOOGLE_LOGIN_CHALLENGE_COOKIE =
  "msw_google_login_challenge";

export const GOOGLE_LOGIN_CHALLENGE_DURATION = 5 * 60;

interface GoogleLoginChallengePayload {
  userId: string;
  googleId: string;
  redirect: string;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET deve ter pelo menos 32 caracteres."
    );
  }

  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret())
    .update(value)
    .digest("base64url");
}

function safeCompare(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);

  if (bufferA.length !== bufferB.length) {
    return false;
  }

  return timingSafeEqual(bufferA, bufferB);
}

export function createGoogleLoginChallengeToken(
  data: Omit<GoogleLoginChallengePayload, "exp">
): string {
  const payload: GoogleLoginChallengePayload = {
    ...data,
    exp:
      Math.floor(Date.now() / 1000) +
      GOOGLE_LOGIN_CHALLENGE_DURATION,
  };

  const encoded = Buffer.from(
    JSON.stringify(payload)
  ).toString("base64url");

  return `${encoded}.${sign(encoded)}`;
}

export function verifyGoogleLoginChallengeToken(
  token: string
): GoogleLoginChallengePayload | null {
  try {
    const parts = token.split(".");

    if (parts.length !== 2) {
      return null;
    }

    const [encoded, receivedSignature] = parts;

    if (!encoded || !receivedSignature) {
      return null;
    }

    const expectedSignature = sign(encoded);

    if (
      !safeCompare(
        receivedSignature,
        expectedSignature
      )
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as GoogleLoginChallengePayload;

    if (
      !payload.userId ||
      !payload.googleId ||
      typeof payload.redirect !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
