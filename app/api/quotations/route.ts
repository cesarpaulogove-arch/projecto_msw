
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { enviarNotificacaoEmail } from "@/lib/notificacoes-email";
import { getClientSession } from "@/lib/client-session";

// ==========================================
// TIPOS
// ==========================================

interface ItemRecebido {
  productId: string;
  quantity: number;
}

type CustomerType = "INDIVIDUAL" | "COMPANY";

interface PedidoCotacao {
  customerType?: CustomerType;
  customerName?: string;
  company?: string;
  nuit?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  password?: string;
  confirmPassword?: string;
  items: ItemRecebido[];
}

interface ClienteAutenticado {
  id: string;
  name: string;
  phone: string;
  email: string | null;
}

interface ClienteResolvido {
  id: string | null;
  name: string;
  phone: string;
  email: string | null;
  novo: boolean;
  visitante: boolean;
}

const MAX_CENTAVOS = 999_999_999_999;
const MAX_LINHAS = 100;
const MAX_QUANTIDADE = 100000;

// ==========================================
// RESPOSTAS JSON
// ==========================================

function resposta(dados: unknown, status = 200) {
  return NextResponse.json(dados, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

function erro(mensagem: string, status: number) {
  return resposta(
    {
      success: false,
      error: mensagem,
    },
    status
  );
}

// ==========================================
// CONVERSÃO MONETÁRIA
// ==========================================

function decimalParaCentavos(valor: string | number): number {
  const texto = String(valor).trim();

  const correspondencia = texto.match(
    /^(-?)(\d+)(?:\.(\d+))?$/
  );

  if (!correspondencia) {
    throw new Error("Valor monetário inválido.");
  }

  const sinal = correspondencia[1] === "-" ? -1 : 1;
  const inteiro = Number(correspondencia[2]);
  const decimal = correspondencia[3] || "";

  if (!Number.isSafeInteger(inteiro)) {
    throw new Error("Valor monetário inválido.");
  }

  const primeirosDigitos = (decimal + "00").slice(0, 2);
  const terceiroDigito = Number(decimal[2] || "0");

  let centavos =
    inteiro * 100 + Number(primeirosDigitos);

  if (terceiroDigito >= 5) {
    centavos++;
  }

  const resultado = centavos * sinal;

  if (
    !Number.isSafeInteger(resultado) ||
    Math.abs(resultado) > MAX_CENTAVOS
  ) {
    throw new Error(
      "Valor monetário ultrapassa o limite permitido."
    );
  }

  return resultado;
}

function formatarDinheiro(centavos: number): string {
  if (
    !Number.isSafeInteger(centavos) ||
    Math.abs(centavos) > MAX_CENTAVOS
  ) {
    throw new Error(
      "Valor monetário ultrapassa o limite permitido."
    );
  }

  return (centavos / 100).toFixed(2);
}

// ==========================================
// VALIDADORES
// ==========================================

function textoOpcional(valor: unknown): string | null {
  if (typeof valor !== "string") {
    return null;
  }

  const resultado = valor.trim();

  return resultado || null;
}

function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validarEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizarTelefone(telefone: string): string {
  let numero = telefone.replace(/\D/g, "");

  if (numero.startsWith("258")) {
    numero = numero.slice(3);
  }

  if (numero.startsWith("0")) {
    numero = numero.slice(1);
  }

  return numero;
}

function telefoneCanonico(telefone: string): string {
  return `+258${normalizarTelefone(telefone)}`;
}

function formatosTelefone(telefone: string): string[] {
  const numero = normalizarTelefone(telefone);

  return [
    numero,
    `0${numero}`,
    `258${numero}`,
    `+258${numero}`,
  ];
}

function validarTelefone(telefone: string): boolean {
  const numero = normalizarTelefone(telefone);

  return (
    telefone.length <= 40 &&
    /^[89]\d{8}$/.test(numero)
  );
}

function validarObjeto(
  valor: unknown
): valor is Record<string, unknown> {
  return (
    typeof valor === "object" &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

// ==========================================
// NÚMERO DA COTAÇÃO
// ==========================================

function gerarNumeroCotacao(): string {
  const ano = new Date().getFullYear();

  const codigo = randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase();

  return `COT-${ano}-${codigo}`;
}

// ==========================================
// VALIDADE — 5 DIAS
// ==========================================

function calcularValidade(dataEmissao: Date): Date {
  const validade = new Date(dataEmissao);

  validade.setDate(validade.getDate() + 5);

  return validade;
}

// ==========================================
// IDENTIFICAR CLIENTE AUTENTICADO
// ==========================================

async function obterClienteAutenticado(): Promise<
  ClienteAutenticado | null
> {
  const sessao = await getClientSession();

  if (!sessao) {
    return null;
  }

  const utilizador = await prisma.user.findUnique({
    where: {
      id: sessao.userId,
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

  if (
    !utilizador ||
    !utilizador.active ||
    utilizador.role !== "CLIENTE"
  ) {
    throw new Error("SESSAO_CLIENTE_INVALIDA");
  }

  return {
    id: utilizador.id,
    name: utilizador.name,
    phone: utilizador.phone,
    email: utilizador.email,
  };
}

// ==========================================
// VALIDAR PRODUTOS
// ==========================================

function validarItens(
  valor: unknown
):
  | { success: true; items: ItemRecebido[] }
  | { success: false; error: string } {
  if (!Array.isArray(valor) || valor.length === 0) {
    return {
      success: false,
      error: "Adicione pelo menos um produto à cotação.",
    };
  }

  if (valor.length > MAX_LINHAS) {
    return {
      success: false,
      error: "A cotação não pode ultrapassar 100 linhas.",
    };
  }

  const items: ItemRecebido[] = [];

  for (const item of valor) {
    if (!validarObjeto(item)) {
      return {
        success: false,
        error: "Existe um produto inválido na cotação.",
      };
    }

    const productId =
      typeof item.productId === "string"
        ? item.productId.trim()
        : "";

    const quantity = item.quantity;

    if (!productId || productId.length > 100) {
      return {
        success: false,
        error: "Identificador de produto inválido.",
      };
    }

    if (
      typeof quantity !== "number" ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      quantity > MAX_QUANTIDADE
    ) {
      return {
        success: false,
        error: "A quantidade deve ser um número inteiro positivo.",
      };
    }

    items.push({
      productId,
      quantity,
    });
  }

  return {
    success: true,
    items,
  };
}

// ==========================================
// RESOLVER OU CRIAR CLIENTE
// ==========================================

async function resolverCliente(
  tx: Prisma.TransactionClient,
  dados: {
    customerName: string;
    phone: string;
    email: string | null;
    password: string;
  },
  clienteAutenticado: ClienteAutenticado | null
): Promise<ClienteResolvido> {
  // 1. Cliente autenticado: reutilizar a conta.

  if (clienteAutenticado) {
    return {
      id: clienteAutenticado.id,
      name: clienteAutenticado.name,
      phone: clienteAutenticado.phone,
      email: clienteAutenticado.email,
      novo: false,
      visitante: false,
    };
  }

  // 2. Validar nome do visitante ou novo cliente.

  const nome = dados.customerName.trim();

  if (nome.length < 2 || nome.length > 150) {
    throw new Error("NOME_CLIENTE_INVALIDO");
  }

  const telefone = telefoneCanonico(dados.phone);

  // 3. Procurar contacto existente.

  const clienteExistente = await tx.user.findFirst({
    where: {
      phone: {
        in: formatosTelefone(dados.phone),
      },
    },
    select: {
      id: true,
    },
  });

  // 4. Contacto já registado.
  // Permitir solicitar cotação como visitante.
  // Não criar conta duplicada nem associar à conta existente.

  if (clienteExistente) {
    return {
      id: null,
      name: nome,
      phone: telefone,
      email: dados.email,
      novo: false,
      visitante: true,
    };
  }

  // 5. Novo cliente: validar palavra-passe.

  if (
    dados.password.length < 9 ||
    dados.password.length > 128
  ) {
    throw new Error("PALAVRA_PASSE_INVALIDA");
  }

  const passwordHash = await bcrypt.hash(
    dados.password,
    12
  );

  // 6. Email opcional.

  if (dados.email) {
    const utilizadorEmail = await tx.user.findUnique({
      where: {
        email: dados.email,
      },
      select: {
        id: true,
      },
    });

    if (utilizadorEmail) {
      throw new Error("EMAIL_JA_REGISTADO");
    }
  }

  // 7. Criar conta permanente.

  const novoCliente = await tx.user.create({
    data: {
      name: nome,
      phone: telefone,
      email: dados.email,
      password: passwordHash,
      role: "CLIENTE",
      active: true,
    },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
    },
  });

  return {
    id: novoCliente.id,
    name: novoCliente.name,
    phone: novoCliente.phone,
    email: novoCliente.email,
    novo: true,
    visitante: false,
  };
}

// ==========================================
// POST — CRIAR COTAÇÃO
// ==========================================

export async function POST(request: NextRequest) {
  try {
    // 1. Identificar cliente autenticado.

    let clienteAutenticado: ClienteAutenticado | null;

    try {
      clienteAutenticado = await obterClienteAutenticado();
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "SESSAO_CLIENTE_INVALIDA"
      ) {
        return erro(
          "A sua sessão não é válida. Inicie sessão novamente.",
          401
        );
      }

      throw error;
    }

    // 2. Receber JSON.

    let corpo: unknown;

    try {
      corpo = await request.json();
    } catch {
      return erro(
        "O conteúdo enviado não é um JSON válido.",
        400
      );
    }

    if (!validarObjeto(corpo)) {
      return erro("Dados da cotação inválidos.", 400);
    }

    const dados = corpo as unknown as PedidoCotacao;

    // 3. Recuperar última cotação do cliente autenticado.

    const ultimaCotacao = clienteAutenticado
      ? await prisma.quotation.findFirst({
          where: {
            userId: clienteAutenticado.id,
          },
          orderBy: {
            createdAt: "desc",
          },
          select: {
            customerType: true,
            company: true,
            nuit: true,
            address: true,
          },
        })
      : null;

    // 4. Tipo de cliente.

    const customerType =
      dados.customerType ??
      ultimaCotacao?.customerType ??
      "INDIVIDUAL";

    if (
      customerType !== "INDIVIDUAL" &&
      customerType !== "COMPANY"
    ) {
      return erro("Tipo de cliente inválido.", 400);
    }

    // 5. Dados do cliente.

    const customerName = clienteAutenticado
      ? clienteAutenticado.name.trim()
      : typeof dados.customerName === "string"
        ? dados.customerName.trim()
        : "";

    const phone = clienteAutenticado
      ? clienteAutenticado.phone.trim()
      : typeof dados.phone === "string"
        ? dados.phone.trim()
        : "";

    const email = clienteAutenticado
      ? clienteAutenticado.email
        ? normalizarEmail(clienteAutenticado.email)
        : null
      : textoOpcional(dados.email)
        ? normalizarEmail(dados.email!)
        : null;

    const companyRecebida =
      typeof dados.company === "string"
        ? textoOpcional(dados.company)
        : ultimaCotacao?.company ?? null;

    const nuitRecebido =
      typeof dados.nuit === "string"
        ? textoOpcional(dados.nuit)
        : ultimaCotacao?.nuit ?? null;

    const company =
      customerType === "COMPANY"
        ? companyRecebida
        : null;

    const nuit =
      customerType === "COMPANY"
        ? nuitRecebido
        : null;

    const address =
      typeof dados.address === "string"
        ? textoOpcional(dados.address)
        : ultimaCotacao?.address ?? null;

    const notes = textoOpcional(dados.notes);

    // 6. Validar nome.

    if (
      !clienteAutenticado &&
      (customerName.length < 2 || customerName.length > 150)
    ) {
      return erro(
        "Introduza um nome válido para o cliente (entre 2 e 150 caracteres).",
        400
      );
    }

    // 7. Validar telefone.

    if (!validarTelefone(phone)) {
      return erro(
        "Introduza um contacto telefónico válido.",
        400
      );
    }

    // 8. Validar empresa e NUIT.

    if (customerType === "COMPANY") {
      if (!company || company.length > 150) {
        return erro(
          "Introduza um nome de empresa válido.",
          400
        );
      }

      if (!nuit || !/^\d{9}$/.test(nuit)) {
        return erro(
          "O NUIT deve conter exactamente 9 dígitos.",
          400
        );
      }
    }

    // 9. Email opcional.

    if (
      email &&
      (email.length > 254 || !validarEmail(email))
    ) {
      return erro(
        "O endereço de email não é válido.",
        400
      );
    }

    // 10. Palavra-passe.
    // Só é obrigatória para contas novas.

    const password =
      typeof dados.password === "string"
        ? dados.password
        : "";

    const confirmPassword =
      typeof dados.confirmPassword === "string"
        ? dados.confirmPassword
        : "";

    if (!clienteAutenticado) {
      if (password && password !== confirmPassword) {
        return erro(
          "As palavras-passe não coincidem.",
          400
        );
      }
    }

    // 11. Validar endereço e observações.

    if (address && address.length > 500) {
      return erro(
        "O endereço não pode ultrapassar 500 caracteres.",
        400
      );
    }

    if (notes && notes.length > 2000) {
      return erro(
        "As observações não podem ultrapassar 2000 caracteres.",
        400
      );
    }

    // 12. Validar produtos.

    const validacaoItens = validarItens(dados.items);

    if (!validacaoItens.success) {
      return erro(validacaoItens.error, 400);
    }

    const itensRecebidos = validacaoItens.items;

    // 13. Consultar produtos.

    const productIds = [
      ...new Set(
        itensRecebidos.map((item) => item.productId)
      ),
    ];

    const produtos = await prisma.product.findMany({
      where: {
        id: {
          in: productIds,
        },
        active: true,
      },
      select: {
        id: true,
        name: true,
        image: true,
        price: true,
        oldPrice: true,
        promotion: true,
      },
    });

    const produtosMap = new Map(
      produtos.map((produto) => [
        produto.id,
        produto,
      ])
    );

    // 14. Verificar produtos em falta.

    const produtosEmFalta = productIds.filter(
      (id) => !produtosMap.has(id)
    );

    if (produtosEmFalta.length > 0) {
      return resposta(
        {
          success: false,
          error:
            "Um ou mais produtos não existem ou estão inactivos. Actualize a cotação.",
          productIds: produtosEmFalta,
        },
        400
      );
    }

    // 15. Calcular preços.

    let subtotalOriginal = 0;
    let totalGeral = 0;

    const linhas = itensRecebidos.map((item) => {
      const produto = produtosMap.get(item.productId);

      if (!produto) {
        throw new Error(
          "Produto não encontrado durante o cálculo."
        );
      }

      const precoActual = decimalParaCentavos(
        produto.price.toString()
      );

      if (precoActual <= 0) {
        throw new Error(
          `Preço inválido no produto ${produto.name}.`
        );
      }

      const precoAnterior =
        produto.oldPrice !== null
          ? decimalParaCentavos(
              produto.oldPrice.toString()
            )
          : precoActual;

      const temPromocao =
        produto.promotion === true &&
        produto.oldPrice !== null &&
        precoAnterior > precoActual;

      const precoOriginal = temPromocao
        ? precoAnterior
        : precoActual;

      const totalOriginalLinha =
        precoOriginal * item.quantity;

      const totalLinha =
        precoActual * item.quantity;

      if (
        !Number.isSafeInteger(totalOriginalLinha) ||
        !Number.isSafeInteger(totalLinha)
      ) {
        throw new Error(
          `O total do produto ${produto.name} ultrapassa o limite permitido.`
        );
      }

      subtotalOriginal += totalOriginalLinha;
      totalGeral += totalLinha;

      if (
        !Number.isSafeInteger(subtotalOriginal) ||
        !Number.isSafeInteger(totalGeral) ||
        subtotalOriginal > MAX_CENTAVOS ||
        totalGeral > MAX_CENTAVOS
      ) {
        throw new Error(
          "Os valores totais da cotação ultrapassam o limite permitido."
        );
      }

      return {
        id: randomUUID(),
        productId: produto.id,
        productName: produto.name,
        productImage: produto.image,
        quantity: item.quantity,
        unitPrice: formatarDinheiro(precoActual),
        originalUnitPrice: formatarDinheiro(precoOriginal),
        total: formatarDinheiro(totalLinha),
      };
    });

    // 16. Calcular desconto.

    const descontoTotal = subtotalOriginal - totalGeral;

    if (
      descontoTotal < 0 ||
      !Number.isSafeInteger(descontoTotal)
    ) {
      throw new Error(
        "Não foi possível calcular o desconto da cotação."
      );
    }

    // 17. Datas.

    const agora = new Date();
    const validUntil = calcularValidade(agora);

    // 18. Criar cliente e cotação na mesma transacção.

    const resultado = await prisma.$transaction(
      async (tx) => {
        const cliente = await resolverCliente(
          tx,
          {
            customerName,
            phone,
            email,
            password,
          },
          clienteAutenticado
        );

        const cotacao = await tx.quotation.create({
          data: {
            id: randomUUID(),

            quoteNumber: gerarNumeroCotacao(),

            // null quando a cotação é de um visitante.
            userId: cliente.id,

            customerType,
            customerName: cliente.name,
            company,
            nuit,
            phone: cliente.phone,
            email: cliente.email,
            address,
            notes,

            subtotalOriginal:
              formatarDinheiro(subtotalOriginal),

            discountTotal:
              formatarDinheiro(descontoTotal),

            total:
              formatarDinheiro(totalGeral),

            currency: "MZN",

            validUntil,

            status: "RASCUNHO",

            createdAt: agora,
            updatedAt: agora,

            items: {
              create: linhas,
            },
          },
          include: {
            items: true,
          },
        });

        return {
          cotacao,
          cliente,
        };
      }
    );

    const { cotacao, cliente } = resultado;

    // 19. Enviar notificação.

    try {
      const emailEnviado = await enviarNotificacaoEmail({
        tipo: "NOVA COTACAO",
        referencia: cotacao.quoteNumber,
        cliente: cotacao.customerName,

        campos: [
          {
            nome: "Tipo de cliente",
            valor:
              cotacao.customerType === "COMPANY"
                ? "Empresa"
                : "Pessoa individual",
          },
          {
            nome: "Empresa",
            valor: cotacao.company || "Não indicada",
          },
          {
            nome: "NUIT",
            valor: cotacao.nuit || "Não indicado",
          },
          {
            nome: "Telefone",
            valor: cotacao.phone,
          },
          {
            nome: "Email",
            valor: cotacao.email || "Não indicado",
          },
          {
            nome: "Endereço",
            valor: cotacao.address || "Não indicado",
          },
          {
            nome: "Observações",
            valor: cotacao.notes || "Nenhuma",
          },
          {
            nome: "Subtotal original",
            valor: `${cotacao.subtotalOriginal.toString()} MZN`,
          },
          {
            nome: "Desconto total",
            valor: `${cotacao.discountTotal.toString()} MZN`,
          },
          {
            nome: "Total final",
            valor: `${cotacao.total.toString()} MZN`,
          },
          {
            nome: "Validade",
            valor: cotacao.validUntil
              ? new Intl.DateTimeFormat("pt-MZ", {
                  timeZone: "Africa/Maputo",
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                }).format(cotacao.validUntil)
              : "Não definida",
          },
          {
            nome: "Estado",
            valor: cotacao.status,
          },
        ],

        itens: cotacao.items.map((item) => ({
          nome: item.productName,
          quantidade: item.quantity,
          preco: `${item.unitPrice.toString()} MZN`,
          precoOriginal: `${item.originalUnitPrice.toString()} MZN`,
          total: `${item.total.toString()} MZN`,
        })),
      });

      if (!emailEnviado) {
        console.error(
          `A cotação ${cotacao.quoteNumber} foi criada, mas a notificação não foi enviada.`
        );
      }
    } catch (emailError) {
      console.error(
        "Erro ao enviar notificação da cotação:",
        emailError
      );
    }

    // 20. Resposta de sucesso.

    return resposta(
      {
        success: true,
        message: "Cotação criada com sucesso.",

        quotation: cotacao,

        customer: {
          id: cliente.id,
          name: cliente.name,
          phone: cliente.phone,
          email: cliente.email,
          isNew: cliente.novo,
          isGuest: cliente.visitante,
        },

        resumo: {
          subtotalOriginal:
            cotacao.subtotalOriginal.toString(),

          descontoTotal:
            cotacao.discountTotal.toString(),

          total:
            cotacao.total.toString(),

          currency: cotacao.currency,
        },
      },
      201
    );

  } catch (error: unknown) {
    console.error("ERRO AO CRIAR COTAÇÃO:", error);

    if (
      error instanceof Error &&
      error.message === "SESSAO_CLIENTE_INVALIDA"
    ) {
      return erro(
        "A sua sessão não é válida. Inicie sessão novamente.",
        401
      );
    }

    if (
      error instanceof Error &&
      error.message === "NOME_CLIENTE_INVALIDO"
    ) {
      return erro(
        "Introduza um nome válido para o cliente.",
        400
      );
    }

    if (
      error instanceof Error &&
      error.message === "PALAVRA_PASSE_INVALIDA"
    ) {
      return erro(
        "A palavra-passe deve conter entre 9 e 128 caracteres.",
        400
      );
    }

    if (
      error instanceof Error &&
      error.message === "EMAIL_JA_REGISTADO"
    ) {
      return erro(
        "Este email já está associado a outra conta. Verifique os dados introduzidos.",
        409
      );
    }

    if (
      validarObjeto(error) &&
      error.code === "P2002"
    ) {
      return erro(
        "Este contacto ou email acabou de ser registado. Actualize os dados e tente novamente.",
        409
      );
    }

    return erro(
      "Não foi possível criar a cotação.",
      500
    );
  }
}
