
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";

import {
  createClientSessionToken,
  CLIENT_SESSION_COOKIE,
  CLIENT_SESSION_DURATION,
} from "@/lib/client-session";

const ADMIN_SESSION_COOKIE = "msw_admin_session";
const ADMIN_SESSION_DURATION = 8 * 60 * 60;

// =====================================================
// SEGURANÇA
// =====================================================

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET deve conter pelo menos 32 caracteres."
    );
  }

  return secret;
}

function safeCompare(a: string, b: string): boolean {
  const secret = getSecret();

  const hashA = createHmac("sha256", secret)
    .update(a)
    .digest();

  const hashB = createHmac("sha256", secret)
    .update(b)
    .digest();

  return timingSafeEqual(hashA, hashB);
}

function normalizarTelefone(phone: string): string {
  return phone.replace(/[\s()-]/g, "");
}

function criarSessaoGestor(email: string): string {
  const expiresAt =
    Date.now() + ADMIN_SESSION_DURATION * 1000;

  const payload = Buffer.from(
    JSON.stringify({ email, expiresAt })
  ).toString("base64url");

  const signature = createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");

  return `${payload}.${signature}`;
}

function erro(mensagem: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: mensagem,
    },
    { status }
  );
}

// =====================================================
// POST - AUTENTICAÇÃO
// =====================================================

export async function POST(request: NextRequest) {
  try {
    // =================================================
    // 1. VALIDAR ORIGEM
    // =================================================

    const origin = request.headers.get("origin");

    if (origin) {
      let originUrl: URL;

      try {
        originUrl = new URL(origin);
      } catch {
        return erro("Origem inválida.", 403);
      }

      if (originUrl.origin !== request.nextUrl.origin) {
        return erro("Pedido não autorizado.", 403);
      }
    }

    getSecret();

    // =================================================
    // 2. LER DADOS
    // =================================================

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return erro("O conteúdo enviado não é válido.", 400);
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return erro("Pedido inválido.", 400);
    }

    const dados = body as Record<string, unknown>;

    const email =
      typeof dados.email === "string"
        ? dados.email.trim().toLowerCase()
        : "";

    const telefone =
      typeof dados.telefone === "string"
        ? normalizarTelefone(dados.telefone)
        : "";

    const password =
      typeof dados.password === "string"
        ? dados.password
        : "";

    if (email && telefone) {
      return erro(
        "Envia apenas o email ou o número de telemóvel.",
        400
      );
    }

    if (!email && !telefone) {
      return erro(
        "Introduz o teu email ou número de telemóvel.",
        400
      );
    }

    // =================================================
    // 3. LOGIN DO GESTOR
    // =================================================

    const gestorEmail = process.env.GESTOR_EMAIL
      ?.trim()
      .toLowerCase();

    const gestorPassword = process.env.GESTOR_PASSWORD;

    if (
      email &&
      gestorEmail &&
      safeCompare(email, gestorEmail)
    ) {
      if (!gestorPassword) {
        return erro(
          "GESTOR_PASSWORD não está configurada no servidor.",
          500
        );
      }

      if (!password) {
        return erro(
          "Introduz a palavra-passe do gestor.",
          400
        );
      }

      if (password.length > 128) {
        return erro("Palavra-passe inválida.", 400);
      }

      if (!safeCompare(password, gestorPassword)) {
        return erro(
          "Email ou palavra-passe incorrectos.",
          401
        );
      }

      const token = criarSessaoGestor(gestorEmail);

      const response = NextResponse.json({
        success: true,
        role: "GESTOR",
        message:
          "Autenticação do gestor efectuada com sucesso.",
      });

      response.cookies.set(
        ADMIN_SESSION_COOKIE,
        token,
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "strict",
          path: "/",
          maxAge: ADMIN_SESSION_DURATION,
        }
      );

      response.cookies.set(
        CLIENT_SESSION_COOKIE,
        "",
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 0,
        }
      );

      return response;
    }

    // =================================================
    // 4. VALIDAR CREDENCIAIS DO CLIENTE
    // =================================================

    if (!password) {
      return erro(
        "Introduz a tua palavra-passe.",
        400
      );
    }

    if (password.length > 128) {
      return erro("Palavra-passe inválida.", 400);
    }

    if (
      telefone &&
      !/^\+[1-9]\d{7,14}$/.test(telefone)
    ) {
      return erro(
        "Número de telemóvel inválido. Usa o indicativo internacional.",
        400
      );
    }

    if (
      email &&
      (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      )
    ) {
      return erro("Email inválido.", 400);
    }

    // =================================================
    // 5. LOCALIZAR CLIENTE
    // =================================================

    const cliente = await prisma.user.findUnique({
      where: email
        ? { email }
        : { phone: telefone },

      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        password: true,
        active: true,
        role: true,
      },
    });

    if (
      !cliente ||
      !cliente.active ||
      cliente.role !== "CLIENTE"
    ) {
      return erro(
        "Email, número de telemóvel ou palavra-passe incorrectos.",
        401
      );
    }

    // =================================================
    // 6. VERIFICAR SE A CONTA ESTÁ ACTIVADA
    // =================================================

    if (!cliente.password) {
      return erro(
        "Esta conta ainda não foi activada. Cria uma palavra-passe para acederes à tua conta.",
        403
      );
    }

    // =================================================
    // 7. VERIFICAR PALAVRA-PASSE
    // =================================================

    const credenciaisValidas = await bcrypt.compare(
      password,
      cliente.password
    );

    if (!credenciaisValidas) {
      return erro(
        "Email, número de telemóvel ou palavra-passe incorrectos.",
        401
      );
    }

    // =================================================
    // 8. REGISTAR ACTIVIDADE
    // =================================================

    await prisma.userActivity.create({
      data: {
        userId: cliente.id,
        action: "LOGIN",
        description: "Iniciou sessão na sua conta.",
      },
    });

    // =================================================
    // 9. CRIAR SESSÃO DO CLIENTE
    // =================================================

    const token = createClientSessionToken({
      id: cliente.id,
      phone: cliente.phone,
      email: cliente.email ?? "",
    });

    const response = NextResponse.json({
      success: true,
      role: "CLIENTE",
      message: "Login efectuado com sucesso.",
      cliente: {
        id: cliente.id,
        nome: cliente.name,
        telefone: cliente.phone,
        email: cliente.email,
      },
    });

    response.cookies.set(
      CLIENT_SESSION_COOKIE,
      token,
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: CLIENT_SESSION_DURATION,
      }
    );

    // =================================================
    // 10. LIMPAR SESSÃO ANTERIOR DO GESTOR
    // =================================================

    response.cookies.set(
      ADMIN_SESSION_COOKIE,
      "",
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 0,
      }
    );

    return response;

  } catch (error) {
    console.error("Erro no login:", error);

    return erro(
      "Não foi possível efectuar o login. Tenta novamente.",
      500
    );
  }
}
