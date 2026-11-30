
import {
  NextRequest,
  NextResponse,
  connection,
} from "next/server";

import { OAuth2Client } from "google-auth-library";
import { timingSafeEqual } from "crypto";

import { prisma } from "@/lib/prisma";

import {
  CLIENT_SESSION_COOKIE,
} from "@/lib/client-session";

import {
  createGoogleRegistrationToken,
  GOOGLE_REGISTRATION_COOKIE,
  GOOGLE_REGISTRATION_DURATION,
} from "@/lib/google-registration";

import {
  createGoogleLoginChallengeToken,
  GOOGLE_LOGIN_CHALLENGE_COOKIE,
  GOOGLE_LOGIN_CHALLENGE_DURATION,
} from "@/lib/google-login-challenge";

const STATE_COOKIE = "msw_google_oauth_state";
const REDIRECT_COOKIE = "msw_google_oauth_redirect";
const MODE_COOKIE = "msw_google_oauth_mode";

// ==========================================
// COMPARAÇÃO SEGURA
// ==========================================

function safeCompare(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);

  if (bufferA.length !== bufferB.length) {
    return false;
  }

  return timingSafeEqual(bufferA, bufferB);
}

// ==========================================
// CONFIGURAÇÃO GOOGLE OAUTH
// ==========================================

function getGoogleClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("Configuração Google OAuth incompleta.");
  }

  return new OAuth2Client(
    clientId,
    clientSecret,
    redirectUri
  );
}

// ==========================================
// DESTINO APÓS AUTENTICAÇÃO
// ==========================================

function obterDestino(request: NextRequest): string {
  const valor = request.cookies.get(REDIRECT_COOKIE)?.value;

  if (!valor) {
    return "/";
  }

  try {
    const destino = new URL(
      valor,
      request.nextUrl.origin
    );

    if (destino.origin !== request.nextUrl.origin) {
      return "/";
    }

    return (
      destino.pathname +
      destino.search +
      destino.hash
    );
  } catch {
    return "/";
  }
}

// ==========================================
// LIMPEZA DOS COOKIES OAUTH
// ==========================================

function limparCookiesOAuth(response: NextResponse) {
  response.cookies.delete(STATE_COOKIE);
  response.cookies.delete(REDIRECT_COOKIE);
  response.cookies.delete(MODE_COOKIE);
}

// ==========================================
// REDIRECCIONAMENTO COM ERRO
// ==========================================

function redirectWithError(
  request: NextRequest,
  error: string
) {
  const response = NextResponse.redirect(
    new URL(
      `/login?googleError=${encodeURIComponent(error)}`,
      request.url
    )
  );

  limparCookiesOAuth(response);

  response.cookies.delete(GOOGLE_REGISTRATION_COOKIE);
  response.cookies.delete(GOOGLE_LOGIN_CHALLENGE_COOKIE);
  response.cookies.delete(CLIENT_SESSION_COOKIE);
  response.cookies.delete("msw_admin_session");

  return response;
}

// ==========================================
// PREPARAR CONCLUSÃO DO REGISTO
// ==========================================

function prepararConclusaoRegisto(
  request: NextRequest,
  data: {
    googleId: string;
    email: string;
    name: string;
  }
) {
  const token = createGoogleRegistrationToken(data);
  const destino = obterDestino(request);

  const response = NextResponse.redirect(
    new URL(
      `/completar-registo?redirect=${encodeURIComponent(destino)}`,
      request.url
    )
  );

  response.cookies.set(
    GOOGLE_REGISTRATION_COOKIE,
    token,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: GOOGLE_REGISTRATION_DURATION,
    }
  );

  limparCookiesOAuth(response);

  response.cookies.delete(CLIENT_SESSION_COOKIE);
  response.cookies.delete("msw_admin_session");
  response.cookies.delete(GOOGLE_LOGIN_CHALLENGE_COOKIE);

  return response;
}

// ==========================================
// PREPARAR CONFIRMAÇÃO DA PALAVRA-PASSE
// ==========================================

function prepararConfirmacaoPassword(
  request: NextRequest,
  data: {
    userId: string;
    googleId: string;
    redirect: string;
  }
) {
  const token = createGoogleLoginChallengeToken(data);

  const response = NextResponse.redirect(
    new URL("/login?googlePassword=1", request.url)
  );

  response.cookies.set(
    GOOGLE_LOGIN_CHALLENGE_COOKIE,
    token,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: GOOGLE_LOGIN_CHALLENGE_DURATION,
    }
  );

  limparCookiesOAuth(response);

  response.cookies.delete(CLIENT_SESSION_COOKIE);
  response.cookies.delete("msw_admin_session");
  response.cookies.delete(GOOGLE_REGISTRATION_COOKIE);

  return response;
}

// ==========================================
// CALLBACK GOOGLE OAUTH
// ==========================================

export async function GET(request: NextRequest) {
  await connection();

  try {
    const code = request.nextUrl.searchParams.get("code");
    const returnedState = request.nextUrl.searchParams.get("state");
    const googleError = request.nextUrl.searchParams.get("error");

    // 1. Verificar cancelamento
    if (googleError) {
      return redirectWithError(request, "cancelled");
    }

    // 2. Validar STATE
    const storedState =
      request.cookies.get(STATE_COOKIE)?.value;

    if (
      !code ||
      !returnedState ||
      !storedState ||
      !safeCompare(returnedState, storedState)
    ) {
      return redirectWithError(request, "invalid_state");
    }

    // 3. Validar modo de autenticação
    const mode = request.cookies.get(MODE_COOKIE)?.value;

    if (mode !== "login" && mode !== "register") {
      return redirectWithError(request, "invalid_mode");
    }

    // 4. Recuperar destino
    const destino = obterDestino(request);

    // 5. Obter tokens Google
    const client = getGoogleClient();

    const { tokens } = await client.getToken(code);

    if (!tokens.id_token) {
      return redirectWithError(request, "invalid_token");
    }

    // 6. Validar identidade Google
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (
      !payload ||
      !payload.sub ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      return redirectWithError(
        request,
        "email_not_verified"
      );
    }

    const googleId = payload.sub;
    const email = payload.email.trim().toLowerCase();
    const name = payload.name?.trim() || "Cliente Google";

    // 7. Procurar conta associada ao Google ID
    const existingGoogleUser = await prisma.user.findUnique({
      where: {
        googleId,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        password: true,
        role: true,
        active: true,
      },
    });

    // ======================================
    // CONTA GOOGLE JÁ EXISTENTE
    // ======================================

    if (existingGoogleUser) {
      if (
        existingGoogleUser.role !== "CLIENTE" ||
        !existingGoogleUser.active
      ) {
        return redirectWithError(
          request,
          "account_unavailable"
        );
      }

      // Conta incompleta: só pode concluir
      // o registo se tiver escolhido "Criar conta".
      if (
        !existingGoogleUser.phone ||
        !existingGoogleUser.password
      ) {
        if (mode === "login") {
          return redirectWithError(
            request,
            "registration_incomplete"
          );
        }

        return prepararConclusaoRegisto(request, {
          googleId,
          email: existingGoogleUser.email || email,
          name: existingGoogleUser.name || name,
        });
      }

      // Conta completa: não permitir novo registo.
      if (mode === "register") {
        return redirectWithError(
          request,
          "account_exists"
        );
      }

      // Login: exigir palavra-passe MSW BUSINESS.
      // O callback NÃO cria sessão.
      return prepararConfirmacaoPassword(request, {
        userId: existingGoogleUser.id,
        googleId,
        redirect: destino,
      });
    }

    // ======================================
    // NÃO EXISTE CONTA ASSOCIADA AO GOOGLE
    // ======================================

    // Se escolheu entrar, não criar conta automaticamente.
    if (mode === "login") {
      return redirectWithError(
        request,
        "account_not_found"
      );
    }

    // 8. Verificar se o email já pertence
    // a outra conta. Não associar automaticamente.
    const existingEmailUser = await prisma.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
      },
    });

    if (existingEmailUser) {
      return redirectWithError(
        request,
        "account_exists"
      );
    }

    // 9. Preparar criação de nova conta Google.
    // A conta só será criada depois de preencher
    // o perfil e definir a palavra-passe.
    return prepararConclusaoRegisto(request, {
      googleId,
      email,
      name,
    });

  } catch (error) {
    console.error(
      "Erro no callback Google OAuth:",
      error
    );

    return redirectWithError(
      request,
      "authentication_failed"
    );
  }
}
