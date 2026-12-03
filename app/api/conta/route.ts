
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";

function resposta(
  data: unknown,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
    },
  });
}

export async function GET() {
  try {
    // 1. Verificar a sessão do cliente
    const session = await getClientSession();

    if (!session) {
      return resposta(
        {
          success: false,
          message: "Sessão inválida ou expirada. Faça login novamente.",
        },
        401
      );
    }

    // 2. Obter os dados actualizados do cliente
    const cliente = await prisma.user.findFirst({
      where: {
        id: session.userId,
        role: "CLIENTE",
        active: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!cliente) {
      return resposta(
        {
          success: false,
          message: "Conta de cliente não encontrada ou inactiva.",
        },
        404
      );
    }

    // 3. Consultar os indicadores da conta
    const [
      totalEncomendas,
      encomendasPendentes,
      encomendasConcluidas,
      encomendasCanceladas,
      totalFavoritos,
      actividades,
      pagamentos,
      encomendas,
      carrinho,
    ] = await Promise.all([
      // Total de encomendas
      prisma.order.count({
        where: {
          userId: cliente.id,
        },
      }),

      // Encomendas ainda em processamento
      prisma.order.count({
        where: {
          userId: cliente.id,
          status: {
            in: [
              "PENDENTE",
              "CONFIRMADA",
              "EM_PREPARACAO",
              "ENVIADA",
            ],
          },
        },
      }),

      // Encomendas entregues
      prisma.order.count({
        where: {
          userId: cliente.id,
          status: "ENTREGUE",
        },
      }),

      // Encomendas canceladas
      prisma.order.count({
        where: {
          userId: cliente.id,
          status: "CANCELADA",
        },
      }),

      // Produtos favoritos
      prisma.favorite.count({
        where: {
          userId: cliente.id,
        },
      }),

      // Histórico de actividades
      prisma.userActivity.findMany({
        where: {
          userId: cliente.id,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 10,
        select: {
          id: true,
          action: true,
          description: true,
          metadata: true,
          createdAt: true,
        },
      }),

      // Histórico de pagamentos
      prisma.payment.findMany({
        where: {
          order: {
            userId: cliente.id,
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 10,
        select: {
          id: true,
          amount: true,
          currency: true,
          method: true,
          status: true,
          paidAt: true,
          createdAt: true,
          order: {
            select: {
              orderNumber: true,
            },
          },
        },
      }),

      // Histórico de encomendas
      prisma.order.findMany({
        where: {
          userId: cliente.id,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 10,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          deliveryFee: true,
          createdAt: true,
          updatedAt: true,
          address: true,
          district: true,
          items: {
            select: {
              id: true,
              productName: true,
              quantity: true,
              unitPrice: true,
              total: true,
            },
          },
        },
      }),

      // Carrinho do cliente
      prisma.cart.findUnique({
        where: {
          userId: cliente.id,
        },
        select: {
          id: true,
          items: {
            select: {
              id: true,
              quantity: true,
            },
          },
        },
      }),
    ]);

    // 4. Preparar os dados para o painel
    const totalArtigosCarrinho =
      carrinho?.items.reduce(
        (total, item) => total + item.quantity,
        0
      ) ?? 0;

    const pagamentosFormatados = pagamentos.map((pagamento) => ({
      id: pagamento.id,
      encomenda: pagamento.order.orderNumber,
      valor: Number(pagamento.amount),
      moeda: pagamento.currency,
      metodo: pagamento.method,
      estado: pagamento.status,
      dataPagamento: pagamento.paidAt,
      dataRegisto: pagamento.createdAt,
    }));

    const encomendasFormatadas = encomendas.map((encomenda) => ({
      ...encomenda,
      total: Number(encomenda.total),
      taxaEntrega: Number(encomenda.deliveryFee),
      artigos: encomenda.items.map((item) => ({
        ...item,
        precoUnitario: Number(item.unitPrice),
        total: Number(item.total),
      })),
      items: undefined,
    }));

    // 5. Devolver os dados da conta
    return resposta({
      success: true,
      cliente: {
        id: cliente.id,
        nome: cliente.name,
        email: cliente.email,
        telefone: cliente.phone,
        dataRegisto: cliente.createdAt,
        ultimaActualizacao: cliente.updatedAt,
      },

      resumo: {
        totalEncomendas,
        encomendasPendentes,
        encomendasConcluidas,
        encomendasCanceladas,
        totalFavoritos,
        totalArtigosCarrinho,
      },

      historicos: {
        encomendas: encomendasFormatadas,
        pagamentos: pagamentosFormatados,
        actividades,
      },

      carrinho: {
        totalArtigos: totalArtigosCarrinho,
        quantidadeProdutos: carrinho?.items.length ?? 0,
      },
    });
  } catch (error) {
    console.error("[API CONTA] Erro:", error);

    return resposta(
      {
        success: false,
        message: "Não foi possível carregar os dados da conta.",
      },
      500
    );
  }
}
