
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";

function resposta(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function PATCH(request: NextRequest) {
  try {
    // 1. Validar a origem do pedido.
    const origin = request.headers.get("origin");

    if (!origin) {
      return resposta(
        { success: false, error: "Pedido não autorizado." },
        403
      );
    }

    try {
      if (new URL(origin).origin !== request.nextUrl.origin) {
        return resposta(
          { success: false, error: "Origem não autorizada." },
          403
        );
      }
    } catch {
      return resposta(
        { success: false, error: "Origem inválida." },
        403
      );
    }

    // 2. Confirmar a sessão do cliente.
    const sessao = await getClientSession();

    if (!sessao) {
      return resposta(
        {
          success: false,
          error: "Sessão expirada. Inicia sessão novamente.",
        },
        401
      );
    }

    // 3. Ler e validar os dados enviados.
    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      !("nome" in body) ||
      typeof body.nome !== "string"
    ) {
      return resposta(
        { success: false, error: "Dados inválidos." },
        400
      );
    }

    const nome = body.nome.trim().replace(/\s+/g, " ");

    if (nome.length < 2) {
      return resposta(
        {
          success: false,
          error: "O nome deve ter pelo menos 2 caracteres.",
        },
        400
      );
    }

    if (nome.length > 100) {
      return resposta(
        {
          success: false,
          error: "O nome não pode ultrapassar 100 caracteres.",
        },
        400
      );
    }

    if (/[\u0000-\u001F\u007F]/.test(nome)) {
      return resposta(
        { success: false, error: "O nome contém caracteres inválidos." },
        400
      );
    }

    // 4. Actualizar apenas o cliente da sessão autenticada.
    const cliente = await prisma.user.update({
      where: {
        id: sessao.userId,
      },
      data: {
        name: nome,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        phoneVerifiedAt: true,
        emailVerifiedAt: true,
        updatedAt: true,
      },
    });

    // 5. Devolver os dados actualizados.
    return resposta({
      success: true,
      message: "Perfil actualizado com sucesso.",
      user: {
        ...cliente,
        phoneVerifiedAt:
          cliente.phoneVerifiedAt?.toISOString() ?? null,
        emailVerifiedAt:
          cliente.emailVerifiedAt?.toISOString() ?? null,
        updatedAt: cliente.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("[API CONTA PERFIL PATCH]", error);

    return resposta(
      {
        success: false,
        error: "Não foi possível actualizar o perfil.",
      },
      500
    );
  }
}
