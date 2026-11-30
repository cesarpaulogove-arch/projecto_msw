
import { NextRequest, NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "crypto";

const STATE_COOKIE = "msw_google_oauth_state";
const REDIRECT_COOKIE = "msw_google_oauth_redirect";
const MODE_COOKIE = "msw_google_oauth_mode";

const OAUTH_DURATION = 10 * 60;

// ==========================================
// VALIDAR DESTINO
// ==========================================

function validarRedirect(valor: string | null): string {
  if (!valor) return "/";

  try {
    const destino = new URL(valor, "http://localhost");

    if (
      destino.origin !== "http://localhost" ||
      !destino.pathname.startsWith("/") ||
      destino.pathname.startsWith("//")
    ) {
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
// INICIAR GOOGLE OAUTH
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      return NextResponse.json(
        {
          success: false,
          message: "Configuração Google OAuth incompleta.",
        },
        { status: 500 }
      );
    }

    // 1. Validar modo de autenticação
    const requestedMode =
      request.nextUrl.searchParams.get("mode");

    if (
      requestedMode !== "login" &&
      requestedMode !== "register"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Modo de autenticação inválido.",
        },
        { status: 400 }
      );
    }

    // 2. Criar cliente OAuth
    const oauthClient = new OAuth2Client(
      clientId,
      clientSecret,
      redirectUri
    );

    // 3. Criar STATE aleatório contra CSRF
    const state = randomBytes(32).toString("hex");

    // 4. Validar destino
    const destino = validarRedirect(
      request.nextUrl.searchParams.get("redirect")
    );

    // 5. Gerar URL de autorização Google
    const authorizationUrl = oauthClient.generateAuthUrl({
      scope: ["openid", "email", "profile"],
      state,
      prompt: "select_account",
      response_type: "code",
    });

    // 6. Redireccionar para Google
    const response = NextResponse.redirect(
      authorizationUrl
    );

    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: OAUTH_DURATION,
    };

    // 7. Guardar STATE
    response.cookies.set(
      STATE_COOKIE,
      state,
      cookieOptions
    );

    // 8. Guardar destino
    response.cookies.set(
      REDIRECT_COOKIE,
      destino,
      cookieOptions
    );

    // 9. Guardar modo: login ou register
    response.cookies.set(
      MODE_COOKIE,
      requestedMode,
      cookieOptions
    );

    // 10. Limpar desafios anteriores
    response.cookies.delete(
      "msw_google_login_challenge"
    );

    response.cookies.delete(
      "msw_google_registration"
    );

    return response;

  } catch (error) {
    console.error(
      "Erro ao iniciar Google OAuth:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Não foi possível iniciar a autenticação Google.",
      },
      { status: 500 }
    );
  }
}
