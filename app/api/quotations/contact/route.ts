import { NextRequest, NextResponse, connection } from "next/server";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";

const headersNoCache = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

function resposta(dados: Record<string, unknown>, status = 200) {
  return NextResponse.json(dados, {
    status,
    headers: headersNoCache,
  });
}

function normalizarTelefone(telefone: string): string {
  let numero = telefone.replace(/\D/g, "");

  if (numero.startsWith("258")) numero = numero.slice(3);
  if (numero.startsWith("0")) numero = numero.slice(1);

  return numero;
}

function formatosTelefone(telefone: string): string[] {
  const numero = normalizarTelefone(telefone);

  return [numero, `0${numero}`, `258${numero}`, `+258${numero}`];
}

async function obterDadosUltimaCotacao(userId: string) {
  return prisma.quotation.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      customerType: true,
      company: true,
      nuit: true,
      address: true,
    },
  });
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    const telefoneRecebido =
      request.nextUrl.searchParams.get("phone")?.trim() ?? "";
    const telefoneNormalizado = normalizarTelefone(telefoneRecebido);

    if (
      telefoneRecebido &&
      (telefoneRecebido.length > 40 || !/^[89]\d{8}$/.test(telefoneNormalizado))
    ) {
      return resposta(
        {
          authenticated: false,
          found: false,
          requiresVerification: false,
          requiresPassword: false,
          requiresSupportValidation: false,
          requiresLogin: false,
          customer: null,
          error: "Introduza um contacto válido.",
        },
        400
      );
    }

    // 1. Se existir sessão, confirmar que o telefone pertence à conta autenticada.
    const sessao = await getClientSession();

    if (sessao) {
      const clienteSessao = await prisma.user.findUnique({
        where: { id: sessao.userId },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          role: true,
          active: true,
        },
      });

      if (
        !clienteSessao ||
        !clienteSessao.active ||
        clienteSessao.role !== "CLIENTE"
      ) {
        return resposta(
          {
            authenticated: false,
            found: false,
            requiresVerification: false,
            requiresPassword: false,
            requiresSupportValidation: false,
            requiresLogin: false,
            customer: null,
            error: "Sessão inválida. Inicie sessão novamente.",
          },
          401
        );
      }

      if (
        telefoneNormalizado &&
        normalizarTelefone(clienteSessao.phone) !== telefoneNormalizado
      ) {
        return resposta({
          authenticated: true,
          found: false,
          requiresVerification: false,
          requiresPassword: false,
          requiresSupportValidation: false,
          requiresLogin: false,
          customer: null,
          message: "O contacto introduzido não corresponde à sua conta.",
        });
      }

      const ultimaCotacao = await obterDadosUltimaCotacao(clienteSessao.id);

      return resposta({
        authenticated: true,
        found: true,
        requiresVerification: false,
        requiresPassword: false,
        requiresSupportValidation: false,
        requiresLogin: false,
        customer: {
          customerName: clienteSessao.name,
          customerType:
            ultimaCotacao?.customerType === "COMPANY" ? "COMPANY" : "INDIVIDUAL",
          company: ultimaCotacao?.company ?? "",
          nuit: ultimaCotacao?.nuit ?? "",
          phone: clienteSessao.phone,
          email: clienteSessao.email ?? "",
          address: ultimaCotacao?.address ?? "",
        },
        message: "Sessão reconhecida. Os dados do cliente foram carregados.",
      });
    }

    // 2. Sem telefone, apenas informar que deve ser introduzido.
    if (!telefoneNormalizado) {
      return resposta({
        authenticated: false,
        found: false,
        requiresVerification: false,
        requiresPassword: false,
        requiresSupportValidation: false,
        requiresLogin: false,
        customer: null,
        message: "Introduza o seu contacto para continuar.",
      });
    }

    // 3. Procurar cliente pelo telefone.
    const cliente = await prisma.user.findFirst({
      where: {
        phone: { in: formatosTelefone(telefoneNormalizado) },
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        active: true,
      },
    });

    if (cliente && (cliente.role !== "CLIENTE" || !cliente.active)) {
      return resposta(
        {
          authenticated: false,
          found: false,
          requiresVerification: false,
          requiresPassword: false,
          requiresSupportValidation: false,
          requiresLogin: false,
          customer: null,
          error: "Não foi possível utilizar este contacto. Contacte a nossa equipa.",
        },
        409
      );
    }

    // 4. Cliente existente: devolver os dados para preencher o formulário.
    if (cliente) {
      const ultimaCotacao = await obterDadosUltimaCotacao(cliente.id);

      return resposta({
        authenticated: false,
        found: true,
        requiresVerification: false,
        requiresPassword: false,
        requiresSupportValidation: false,
        requiresLogin: false,
        customer: {
          customerName: cliente.name,
          customerType:
            ultimaCotacao?.customerType === "COMPANY" ? "COMPANY" : "INDIVIDUAL",
          company: ultimaCotacao?.company ?? "",
          nuit: ultimaCotacao?.nuit ?? "",
          phone: cliente.phone,
          email: cliente.email ?? "",
          address: ultimaCotacao?.address ?? "",
        },
        message: "Contacto reconhecido. Os dados disponíveis do cliente foram carregados.",
      });
    }

    // 5. Novo contacto.
    return resposta({
      authenticated: false,
      found: false,
      requiresVerification: false,
      requiresPassword: true,
      requiresSupportValidation: false,
      requiresLogin: false,
      customer: null,
      message: "Novo contacto. Preencha os seus dados e defina uma palavra-passe para criar a sua conta.",
    });
  } catch (error) {
    console.error("Erro ao verificar contacto:", error);

    return resposta(
      {
        authenticated: false,
        found: false,
        requiresVerification: false,
        requiresPassword: false,
        requiresSupportValidation: false,
        requiresLogin: false,
        customer: null,
        error: "Não foi possível verificar o contacto.",
      },
      500
    );
  }
}
