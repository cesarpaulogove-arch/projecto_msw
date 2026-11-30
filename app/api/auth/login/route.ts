
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";

import {
  createClientSessionToken,
  CLIENT_SESSION_COOKIE,
  CLIENT_SESSION_DURATION,
} from "@/lib/client-session";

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
    // 1. VALIDAR PEDIDO
    // =================================================

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return erro("Pedido inválido.", 400);
    }

    getSecret();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const telefone =
      typeof body.telefone === "string"
        ? normalizarTelefone(body.telefone)
        : "";

    const password =
      typeof body.password === "string"
        ? body.password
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
    // 2. LOGIN DO GESTOR PELO .ENV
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
        return erro(
          "Palavra-passe inválida.",
          400
        );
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
        "msw_admin_session",
        token,
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "strict",
          path: "/",
          maxAge: ADMIN_SESSION_DURATION,
        }
      );

      // Limpar sessão anterior do cliente.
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
    // 3. VALIDAR CREDENCIAIS DO CLIENTE
    // =================================================

    if (!password) {
      return erro(
        "Introduz a tua palavra-passe.",
        400
      );
    }

    if (password.length > 128) {
      return erro(
        "Palavra-passe inválida.",
        400
      );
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
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return erro("Email inválido.", 400);
    }

    // =================================================
    // 4. LOCALIZAR CLIENTE NO PRISMA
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
    // 5. VERIFICAR SE A CONTA POSSUI PALAVRA-PASSE
    // =================================================

    if (!cliente.password) {
      return erro(
        "Esta conta ainda não possui uma palavra-passe MSW BUSINESS configurada. Conclui primeiro o processo de registo.",
        401
      );
    }

    // =================================================
    // 6. VALIDAR PALAVRA-PASSE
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
    // 7. CRIAR SESSÃO DO CLIENTE
    // =================================================

    const token = createClientSessionToken({
      id: cliente.id,
      phone: cliente.phone,
      email: cliente.email,
    });

    const response = NextResponse.json({
      success: true,
      role: "CLIENTE",
      message: "Login efectuado com sucesso.",
      cliente: {
        id: cliente.id,
        nome: cliente.name,
        telefone: cliente.phone,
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

    // Limpar sessão anterior do gestor.
    response.cookies.set(
      "msw_admin_session",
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
      "Não foi possível efectuar o login.",
      500
    );
  }
}
