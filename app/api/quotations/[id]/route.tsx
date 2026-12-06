
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";
import { verificarSessaoGestor } from "@/lib/auth-gestor";

interface RouteParams {
  params: Promise<{ id: string }>;
}

type QuotationStatus =
  | "RASCUNHO"
  | "EMITIDA"
  | "ACEITE"
  | "REJEITADA"
  | "EXPIRADA";

type CustomerType = "INDIVIDUAL" | "COMPANY";

const estadosPermitidos: QuotationStatus[] = [
  "RASCUNHO",
  "EMITIDA",
  "ACEITE",
  "REJEITADA",
  "EXPIRADA",
];

function erro(mensagem: string, status: number) {
  return NextResponse.json(
    { success: false, error: mensagem },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

function sucesso(dados: unknown, status = 200) {
  return NextResponse.json(dados, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function validarId(id: string) {
  return (
    typeof id === "string" &&
    id.trim().length > 0 &&
    id.length <= 100
  );
}

function textoOpcional(
  valor: unknown
): string | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;

  if (typeof valor !== "string") return undefined;

  const resultado = valor.trim();
  return resultado || null;
}

function validarEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function obterPermissoes() {
  const [gestor, cliente] = await Promise.all([
    verificarSessaoGestor(),
    getClientSession(),
  ]);

  // Se existir sessão de gestor válida, prevalece a permissão administrativa.
  if (gestor) {
    return {
      tipo: "GESTOR" as const,
      userId: null,
    };
  }

  if (cliente) {
    return {
      tipo: "CLIENTE" as const,
      userId: cliente.userId,
    };
  }

  return null;
}

// ==========================================
// GET — CONSULTAR COTAÇÃO
// ==========================================

export async function GET(
  _request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params;

    if (!validarId(id)) {
      return erro("Identificador da cotação inválido.", 400);
    }

    const permissao = await obterPermissoes();

    if (!permissao) {
      return erro("Autenticação necessária.", 401);
    }

    const cotacao = await prisma.quotation.findFirst({
      where: {
        id,
        ...(permissao.tipo === "CLIENTE"
          ? { userId: permissao.userId }
          : {}),
      },
      include: {
        items: {
          orderBy: { id: "asc" },
        },
      },
    });

    if (!cotacao) {
      return erro("Cotação não encontrada.", 404);
    }

    return sucesso({
      success: true,
      quotation: cotacao,
      resumo: {
        subtotalOriginal: cotacao.subtotalOriginal.toString(),
        descontoTotal: cotacao.discountTotal.toString(),
        total: cotacao.total.toString(),
        currency: cotacao.currency,
        quantidadeItens: cotacao.items.reduce(
          (soma, item) => soma + item.quantity,
          0
        ),
      },
    });
  } catch (error) {
    console.error("Erro ao consultar cotação:", error);
    return erro("Não foi possível consultar a cotação.", 500);
  }
}

// ==========================================
// PATCH — ACTUALIZAR COTAÇÃO
// ==========================================

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params;

    if (!validarId(id)) {
      return erro("Identificador da cotação inválido.", 400);
    }

    const permissao = await obterPermissoes();

    if (!permissao) {
      return erro("Autenticação necessária.", 401);
    }

    const cotacao = await prisma.quotation.findFirst({
      where: {
        id,
        ...(permissao.tipo === "CLIENTE"
          ? { userId: permissao.userId }
          : {}),
      },
      select: {
        id: true,
        status: true,
        customerType: true,
      },
    });

    if (!cotacao) {
      return erro("Cotação não encontrada.", 404);
    }

    // O cliente só pode editar uma cotação ainda em rascunho.
    if (
      permissao.tipo === "CLIENTE" &&
      cotacao.status !== "RASCUNHO"
    ) {
      return erro(
        "Só é possível actualizar uma cotação que esteja em rascunho.",
        409
      );
    }

    let dados: Record<string, unknown>;

    try {
      const body: unknown = await request.json();

      if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
      ) {
        return erro("Dados enviados inválidos.", 400);
      }

      dados = body as Record<string, unknown>;
    } catch {
      return erro("Dados enviados inválidos.", 400);
    }

    const camposPermitidosGestor = [
      "customerName",
      "company",
      "phone",
      "email",
      "address",
      "notes",
      "customerType",
      "nuit",
      "status",
    ];

    // O cliente só pode alterar endereço e observações.
    const camposPermitidosCliente = [
      "address",
      "notes",
    ];

    const camposPermitidos =
      permissao.tipo === "GESTOR"
        ? camposPermitidosGestor
        : camposPermitidosCliente;

    const camposRecebidos = Object.keys(dados);

    const campoNaoPermitido = camposRecebidos.find(
      (campo) => !camposPermitidos.includes(campo)
    );

    if (campoNaoPermitido) {
      return erro(
        `Não tem autorização para alterar o campo ${campoNaoPermitido}.`,
        403
      );
    }

    const data: {
      customerName?: string;
      company?: string | null;
      phone?: string;
      email?: string | null;
      address?: string | null;
      notes?: string | null;
      customerType?: CustomerType;
      nuit?: string | null;
      status?: QuotationStatus;
    } = {};

    // NOME — apenas gestor
    if (dados.customerName !== undefined) {
      if (
        typeof dados.customerName !== "string" ||
        dados.customerName.trim().length < 2 ||
        dados.customerName.trim().length > 150
      ) {
        return erro("Nome do cliente inválido.", 400);
      }

      data.customerName = dados.customerName.trim();
    }

    // EMPRESA — apenas gestor
    if (dados.company !== undefined) {
      const company = textoOpcional(dados.company);

      if (
        company === undefined ||
        (company !== null && company.length > 150)
      ) {
        return erro("Nome da empresa inválido.", 400);
      }

      data.company = company;
    }

    // TELEFONE — apenas gestor
    if (dados.phone !== undefined) {
      if (
        typeof dados.phone !== "string" ||
        dados.phone.trim().replace(/\D/g, "").length < 9 ||
        dados.phone.trim().length > 40
      ) {
        return erro("Contacto telefónico inválido.", 400);
      }

      data.phone = dados.phone.trim();
    }

    // EMAIL — apenas gestor
    if (dados.email !== undefined) {
      const email = textoOpcional(dados.email);

      if (
        email === undefined ||
        (email !== null && !validarEmail(email))
      ) {
        return erro("Endereço de email inválido.", 400);
      }

      data.email = email;
    }

    // ENDEREÇO
    if (dados.address !== undefined) {
      const address = textoOpcional(dados.address);

      if (
        address === undefined ||
        (address !== null && address.length > 500)
      ) {
        return erro("Endereço inválido.", 400);
      }

      data.address = address;
    }

    // OBSERVAÇÕES
    if (dados.notes !== undefined) {
      const notes = textoOpcional(dados.notes);

      if (
        notes === undefined ||
        (notes !== null && notes.length > 2000)
      ) {
        return erro("Observações inválidas.", 400);
      }

      data.notes = notes;
    }

    // TIPO DE CLIENTE — apenas gestor
    if (dados.customerType !== undefined) {
      if (
        dados.customerType !== "INDIVIDUAL" &&
        dados.customerType !== "COMPANY"
      ) {
        return erro("Tipo de cliente inválido.", 400);
      }

      data.customerType = dados.customerType;
    }

    // NUIT — apenas gestor
    if (dados.nuit !== undefined) {
      const nuit = textoOpcional(dados.nuit);

      if (
        nuit === undefined ||
        (nuit !== null && !/^\d{9}$/.test(nuit))
      ) {
        return erro(
          "NUIT inválido. Deve conter exactamente 9 dígitos.",
          400
        );
      }

      const tipoFinal =
        data.customerType ?? cotacao.customerType;

      if (tipoFinal === "COMPANY" && nuit === null) {
        return erro(
          "O NUIT é obrigatório para clientes empresariais.",
          400
        );
      }

      data.nuit = nuit;
    }

    // Garantir NUIT quando o gestor muda o tipo para empresa.
    if (
      data.customerType === "COMPANY" &&
      dados.nuit === undefined
    ) {
      return erro(
        "Ao alterar o tipo para empresa, deve fornecer o NUIT.",
        400
      );
    }

    // ESTADO — apenas gestor
    if (dados.status !== undefined) {
      if (
        typeof dados.status !== "string" ||
        !estadosPermitidos.includes(
          dados.status as QuotationStatus
        )
      ) {
        return erro("Estado da cotação inválido.", 400);
      }

      data.status = dados.status as QuotationStatus;
    }

    if (Object.keys(data).length === 0) {
      return erro(
        "Não foram fornecidos dados para actualizar.",
        400
      );
    }

    // Campos financeiros, itens, validade e userId nunca são aceites.
    const cotacaoActualizada = await prisma.quotation.update({
      where: { id },
      data,
      include: {
        items: {
          orderBy: { id: "asc" },
        },
      },
    });

    return sucesso({
      success: true,
      message: "Cotação actualizada com sucesso.",
      quotation: cotacaoActualizada,
      resumo: {
        subtotalOriginal:
          cotacaoActualizada.subtotalOriginal.toString(),
        descontoTotal:
          cotacaoActualizada.discountTotal.toString(),
        total: cotacaoActualizada.total.toString(),
        currency: cotacaoActualizada.currency,
      },
    });
  } catch (error) {
    console.error("Erro ao actualizar cotação:", error);
    return erro("Não foi possível actualizar a cotação.", 500);
  }
}

// ==========================================
// DELETE — ELIMINAR COTAÇÃO
// ==========================================

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params;

    if (!validarId(id)) {
      return erro("Identificador da cotação inválido.", 400);
    }

    // Apenas gestores podem eliminar cotações.
    const gestor = await verificarSessaoGestor();

    if (!gestor) {
      return erro(
        "Não tem autorização para eliminar cotações.",
        403
      );
    }

    const cotacao = await prisma.quotation.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
      },
    });

    if (!cotacao) {
      return erro("Cotação não encontrada.", 404);
    }

    if (cotacao.status === "ACEITE") {
      return erro(
        "Não é permitido eliminar uma cotação aceite.",
        409
      );
    }

    await prisma.quotation.delete({
      where: { id },
    });

    return sucesso({
      success: true,
      message: "Cotação eliminada com sucesso.",
    });
  } catch (error) {
    console.error("Erro ao eliminar cotação:", error);
    return erro("Não foi possível eliminar a cotação.", 500);
  }
}
