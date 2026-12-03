
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";

import {
  createClientSessionToken,
  CLIENT_SESSION_COOKIE,
  CLIENT_SESSION_DURATION,
} from "@/lib/client-session";

const ADMIN_SESSION_COOKIE = "msw_admin_session";

// =====================================================
// FUNÇÕES AUXILIARES
// =====================================================

function normalizarTelefone(phone: string): string {
  return phone.replace(/[\s()-]/g, "");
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
// POST - REGISTO DE NOVO CLIENTE
// =====================================================

export async function POST(request: NextRequest) {
  try {
    // =================================================
    // 1. VALIDAR ORIGEM DO PEDIDO
    // =================================================

    const origin = request.headers.get("origin");

    if (!origin) {
      return erro("Pedido não autorizado.", 403);
    }

    let originUrl: URL;

    try {
      originUrl = new URL(origin);
    } catch {
      return erro("Origem inválida.", 403);
    }

    if (originUrl.origin !== request.nextUrl.origin) {
      return erro("Pedido não autorizado.", 403);
    }

    // =================================================
    // 2. LER E VALIDAR O CORPO DO PEDIDO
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
      return erro("Dados inválidos.", 400);
    }

    const dados = body as Record<string, unknown>;

    const nome =
      typeof dados.nome === "string"
        ? dados.nome.trim()
        : "";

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

    const confirmarPassword =
      typeof dados.confirmarPassword === "string"
        ? dados.confirmarPassword
        : "";

    // =================================================
    // 3. CAMPOS OBRIGATÓRIOS
    // =================================================

    if (
      !nome ||
      !email ||
      !telefone ||
      !password ||
      !confirmarPassword
    ) {
      return erro(
        "Preenche todos os campos para criar a tua conta.",
        400
      );
    }

    // =================================================
    // 4. VALIDAR NOME
    // =================================================

    if (nome.length < 2 || nome.length > 100) {
      return erro(
        "O nome deve ter entre 2 e 100 caracteres.",
        400
      );
    }

    // =================================================
    // 5. VALIDAR EMAIL
    // =================================================

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return erro(
        "Introduz um endereço de email válido.",
        400
      );
    }

    // =================================================
    // 6. VALIDAR TELEFONE
    // =================================================

    if (!/^\+[1-9]\d{7,14}$/.test(telefone)) {
      return erro(
        "Introduz um telefone válido com indicativo internacional. Exemplo: +258841234567.",
        400
      );
    }

    // =================================================
    // 7. VALIDAR PALAVRA-PASSE
    // =================================================

    if (password.length < 9) {
      return erro(
        "A palavra-passe deve conter pelo menos 9 caracteres.",
        400
      );
    }

    if (password.length > 128) {
      return erro(
        "A palavra-passe não pode ultrapassar 128 caracteres.",
        400
      );
    }

    if (password !== confirmarPassword) {
      return erro(
        "As palavras-passe não coincidem.",
        400
      );
    }

    // =================================================
    // 8. VERIFICAR EMAIL E TELEFONE EXISTENTES
    // =================================================

    const utilizadorExistente = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { phone: telefone },
        ],
      },
      select: {
        email: true,
        phone: true,
      },
    });

    if (utilizadorExistente) {
      if (utilizadorExistente.email === email) {
        return erro(
          "Este email já está associado a uma conta.",
          409
        );
      }

      if (utilizadorExistente.phone === telefone) {
        return erro(
          "Este número de telemóvel já está associado a uma conta.",
          409
        );
      }
    }

    // =================================================
    // 9. GERAR HASH DA PALAVRA-PASSE
    // =================================================

    const passwordHash = await bcrypt.hash(password, 12);

    // =================================================
    // 10. CRIAR CONTA E CARRINHO
    // =================================================

    const cliente = await prisma.user.create({
      data: {
        name: nome,
        email,
        phone: telefone,
        password: passwordHash,

        role: "CLIENTE",
        active: true,

        emailVerifiedAt: null,
        phoneVerifiedAt: null,

        cart: {
          create: {},
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
      },
    });

    // =================================================
    // 11. CRIAR SESSÃO DO CLIENTE
    // =================================================

    const sessionToken = createClientSessionToken({
      id: cliente.id,
      phone: cliente.phone,
      email: cliente.email,
    });

    const response = NextResponse.json(
      {
        success: true,
        role: "CLIENTE",
        message: "Conta criada com sucesso.",
        cliente: {
          id: cliente.id,
          nome: cliente.name,
          email: cliente.email,
          telefone: cliente.phone,
        },
      },
      { status: 201 }
    );

    response.cookies.set(
      CLIENT_SESSION_COOKIE,
      sessionToken,
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: CLIENT_SESSION_DURATION,
      }
    );

    // =================================================
    // 12. LIMPAR SESSÃO ANTERIOR DO GESTOR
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
    // =================================================
    // 13. TRATAR DUPLICAÇÕES NA BASE DE DADOS
    // =================================================

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const campo = Array.isArray(error.meta?.target)
        ? error.meta.target.map(String)
        : [];

      if (campo.includes("email")) {
        return erro(
          "Este email já está associado a uma conta.",
          409
        );
      }

      if (campo.includes("phone")) {
        return erro(
          "Este número de telemóvel já está associado a uma conta.",
          409
        );
      }

      return erro(
        "O email ou número de telemóvel já está associado a outra conta.",
        409
      );
    }

    // =================================================
    // 14. ERRO INESPERADO
    // =================================================

    console.error(
      "Erro no registo do cliente:",
      error
    );

    return erro(
      "Não foi possível criar a conta. Tenta novamente.",
      500
    );
  }
}
