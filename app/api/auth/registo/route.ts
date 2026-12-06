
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
// POST - REGISTO OU IDENTIFICAÇÃO DE CLIENTE
// =====================================================

export async function POST(request: NextRequest) {
  try {
    // 1. VALIDAR ORIGEM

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

    // 2. LER DADOS

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return erro("O conteúdo enviado não é válido.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return erro("Dados inválidos.", 400);
    }

    const dados = body as Record<string, unknown>;

    const nome =
      typeof dados.nome === "string" ? dados.nome.trim() : "";

    const emailInformado =
      typeof dados.email === "string"
        ? dados.email.trim().toLowerCase()
        : "";

    const email = emailInformado || null;

    const telefone =
      typeof dados.telefone === "string"
        ? normalizarTelefone(dados.telefone)
        : "";

    const password =
      typeof dados.password === "string" ? dados.password : "";

    const confirmarPassword =
      typeof dados.confirmarPassword === "string"
        ? dados.confirmarPassword
        : "";

    // 3. CAMPOS OBRIGATÓRIOS

    if (!nome || !telefone || !password || !confirmarPassword) {
      return erro(
        "Preenche o nome, telefone e os campos da palavra-passe.",
        400
      );
    }

    // 4. VALIDAR NOME

    if (nome.length < 2 || nome.length > 100) {
      return erro("O nome deve ter entre 2 e 100 caracteres.", 400);
    }

    // 5. VALIDAR EMAIL (OPCIONAL)

    if (
      email &&
      (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      )
    ) {
      return erro("Introduz um endereço de email válido.", 400);
    }

    // 6. VALIDAR TELEFONE

    if (!/^\+[1-9]\d{7,14}$/.test(telefone)) {
      return erro(
        "Introduz um telefone válido com indicativo internacional. Exemplo: +258841234567.",
        400
      );
    }

    // 7. VALIDAR PALAVRA-PASSE

    if (password.length < 9 || password.length > 128) {
      return erro(
        "A palavra-passe deve conter entre 9 e 128 caracteres.",
        400
      );
    }

    if (password !== confirmarPassword) {
      return erro("As palavras-passe não coincidem.", 400);
    }

    // 8. PROCURAR CLIENTE PELO TELEFONE

    const clienteTelefone = await prisma.user.findUnique({
      where: { phone: telefone },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        password: true,
        role: true,
        active: true,
      },
    });

    // =================================================
    // 9. CLIENTE JÁ EXISTENTE
    // =================================================

    if (clienteTelefone) {
      if (
        clienteTelefone.role !== "CLIENTE" ||
        !clienteTelefone.active
      ) {
        return erro(
          "Não foi possível continuar. Contacta o apoio ao cliente.",
          403
        );
      }

      if (clienteTelefone.password) {
        return erro(
          "Este número já possui uma conta. Inicia sessão ou recupera a palavra-passe.",
          409
        );
      }

      return NextResponse.json(
        {
          success: false,
          requiresActivation: true,
          message:
            "Este contacto já está registado como cliente. Para proteger o histórico de cotações e compras, solicita a activação da conta ao apoio ao cliente.",
        },
        { status: 409 }
      );
    }

    // =================================================
    // 10. VERIFICAR EMAIL (SE FOR FORNECIDO)
    // =================================================

    if (email) {
      const clienteEmail = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (clienteEmail) {
        return erro(
          "Este email já está associado a outra conta.",
          409
        );
      }
    }

    // =================================================
    // 11. GERAR HASH DA PALAVRA-PASSE
    // =================================================

    const passwordHash = await bcrypt.hash(password, 12);

    // =================================================
    // 12. CRIAR NOVO CLIENTE E CARRINHO
    // =================================================

    const cliente = await prisma.user.create({
      data: {
        name: nome,
        email: email || null,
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
    // 13. CRIAR SESSÃO
    // =================================================

const sessionToken = createClientSessionToken({
  id: cliente.id,
  phone: cliente.phone,
  email: cliente.email ?? "",
});

    const response = NextResponse.json(
      {
        success: true,
        role: "CLIENTE",
        message: "Conta criada com sucesso.",
        contaAtivada: false,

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

    // 14. LIMPAR SESSÃO DO GESTOR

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
    // 15. TRATAR DUPLICAÇÕES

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

    // 16. ERRO INESPERADO

    console.error("Erro no registo do cliente:", error);

    return erro(
      "Não foi possível criar a conta. Tenta novamente.",
      500
    );
  }
}
