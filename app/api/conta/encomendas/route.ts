
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";

export async function GET() {
  try {
    const sessao = await getClientSession();

    if (!sessao) {
      return NextResponse.json(
        { success: false, message: "Sessão não autenticada." },
        { status: 401 }
      );
    }

    const encomendas = await prisma.order.findMany({
      where: {
        userId: sessao.userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        phone: true,
        email: true,
        address: true,
        district: true,
        notes: true,
        deliveryFee: true,
        total: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        items: {
          select: {
            id: true,
            productId: true,
            productName: true,
            quantity: true,
            unitPrice: true,
            originalUnitPrice: true,
            total: true,
            product: {
              select: {
                image: true,
              },
            },
          },
        },
        payments: {
          orderBy: {
            createdAt: "desc",
          },
          select: {
            id: true,
            amount: true,
            currency: true,
            method: true,
            status: true,
            providerReference: true,
            paidAt: true,
            createdAt: true,
          },
        },
      },
    });

    const resultado = encomendas.map((encomenda) => ({
      ...encomenda,
      deliveryFee: encomenda.deliveryFee.toString(),
      total: encomenda.total.toString(),
      createdAt: encomenda.createdAt.toISOString(),
      updatedAt: encomenda.updatedAt.toISOString(),

      items: encomenda.items.map((item) => ({
        ...item,
        unitPrice: item.unitPrice.toString(),
        originalUnitPrice:
          item.originalUnitPrice?.toString() ?? null,
        total: item.total.toString(),
      })),

      payments: encomenda.payments.map((pagamento) => ({
        ...pagamento,
        amount: pagamento.amount.toString(),
        createdAt: pagamento.createdAt.toISOString(),
        paidAt: pagamento.paidAt?.toISOString() ?? null,
      })),
    }));

    return NextResponse.json({
      success: true,
      total: resultado.length,
      encomendas: resultado,
    });
  } catch (error) {
    console.error("Erro ao consultar encomendas:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Não foi possível carregar as encomendas.",
      },
      { status: 500 }
    );
  }
}
