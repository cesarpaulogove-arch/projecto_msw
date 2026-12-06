import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FileText,
  Package,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";

export const instant = false;

function formatarMoeda(valor: number, moeda = "MZN") {
  return new Intl.NumberFormat("pt-MZ", {
    style: "currency",
    currency: moeda,
    minimumFractionDigits: 2,
  }).format(valor);
}

function formatarData(data: Date) {
  return new Intl.DateTimeFormat("pt-MZ", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(data);
}

function obterEstado(estado: string) {
  const estados: Record<
    string,
    { label: string; classe: string }
  > = {
    RASCUNHO: {
      label: "Em preparação",
      classe: "bg-slate-100 text-slate-700",
    },
    EMITIDA: {
      label: "Emitida",
      classe: "bg-blue-100 text-blue-700",
    },
    ACEITE: {
      label: "Aceite",
      classe: "bg-emerald-100 text-emerald-700",
    },
    REJEITADA: {
      label: "Rejeitada",
      classe: "bg-red-100 text-red-700",
    },
    EXPIRADA: {
      label: "Expirada",
      classe: "bg-amber-100 text-amber-700",
    },
  };

  return (
    estados[estado] ?? {
      label: estado,
      classe: "bg-slate-100 text-slate-700",
    }
  );
}

export default async function CotacoesPage() {
  await connection();

  const sessao = await getClientSession();

  if (!sessao) {
    redirect("/conta/acesso?redirect=%2Fconta%2Fcotacoes");
  }

  const cliente = await prisma.user.findFirst({
    where: {
      id: sessao.userId,
      role: "CLIENTE",
      active: true,
    },
    select: {
      id: true,
      name: true,
    },
  });

  if (!cliente) {
    redirect("/conta/acesso");
  }

  const cotacoes = await prisma.quotation.findMany({
    where: {
      userId: cliente.id,
    },
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      quoteNumber: true,
      customerName: true,
      company: true,
      total: true,
      currency: true,
      status: true,
      createdAt: true,
      validUntil: true,
      _count: {
        select: {
          items: true,
        },
      },
    },
  });

  const totalCotacoes = cotacoes.length;

  const cotacoesAceites = cotacoes.filter(
    (cotacao) => cotacao.status === "ACEITE"
  ).length;

  const cotacoesPendentes = cotacoes.filter(
    (cotacao) =>
      cotacao.status === "RASCUNHO" ||
      cotacao.status === "EMITIDA"
  ).length;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* VOLTAR */}
        <Link
          href="/conta"
          className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#701F32]"
        >
          <ArrowLeft size={17} />
          Voltar à minha conta
        </Link>

        {/* CABEÇALHO */}
        <div className="mb-8">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#701F32]/10 text-[#701F32]">
            <FileText size={24} />
          </div>

          <h1 className="text-2xl font-black tracking-tight text-[#071B2D] sm:text-3xl">
            Minhas cotações
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Consulte as cotações solicitadas, acompanhe o respectivo
            estado e reveja os valores e artigos apresentados.
          </p>
        </div>

        {/* RESUMO */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Total de cotações
              </span>
              <FileText size={20} className="text-[#701F32]" />
            </div>

            <p className="mt-3 text-3xl font-black text-[#071B2D]">
              {totalCotacoes}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Em processamento
              </span>
              <CalendarDays size={20} className="text-blue-600" />
            </div>

            <p className="mt-3 text-3xl font-black text-[#071B2D]">
              {cotacoesPendentes}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">
                Cotações aceites
              </span>
              <Package size={20} className="text-emerald-600" />
            </div>

            <p className="mt-3 text-3xl font-black text-[#071B2D]">
              {cotacoesAceites}
            </p>
          </div>
        </div>

        {/* LISTAGEM */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="font-bold text-[#071B2D]">
                Histórico de cotações
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Cotações associadas à sua conta
              </p>
            </div>

            <Link
              href="/produtos"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#701F32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#571827]"
            >
              Explorar produtos
              <ArrowRight size={16} />
            </Link>
          </div>

          {cotacoes.length === 0 ? (
            <div className="px-5 py-16 text-center sm:px-8">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText size={30} />
              </div>

              <h3 className="text-lg font-bold text-[#071B2D]">
                Ainda não tem cotações
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Quando solicitar uma cotação de produtos, poderá
                acompanhar aqui o seu histórico e consultar os
                respectivos detalhes.
              </p>

              <Link
                href="/produtos"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#701F32] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#571827]"
              >
                Ver produtos
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {cotacoes.map((cotacao) => {
                const estado = obterEstado(cotacao.status);

                return (
                  <article
                    key={cotacao.id}
                    className="flex flex-col gap-4 px-5 py-5 transition hover:bg-slate-50/70 sm:px-6 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-bold text-[#071B2D]">
                          {cotacao.quoteNumber}
                        </h3>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${estado.classe}`}
                        >
                          {estado.label}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-slate-600">
                        {cotacao.customerName}
                        {cotacao.company
                          ? ` · ${cotacao.company}`
                          : ""}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays size={14} />
                          {formatarData(cotacao.createdAt)}
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          <Package size={14} />
                          {cotacao._count.items}{" "}
                          {cotacao._count.items === 1
                            ? "artigo"
                            : "artigos"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4 sm:justify-end lg:min-w-[240px] lg:border-0 lg:pt-0">
                      <div className="lg:text-right">
                        <p className="text-xs text-slate-500">
                          Valor total
                        </p>
                        <p className="mt-1 text-lg font-black text-[#071B2D]">
                          {formatarMoeda(
                            Number(cotacao.total),
                            cotacao.currency
                          )}
                        </p>
                      </div>

                      <Link
                        href={`/conta/cotacoes/${cotacao.id}`}
                        aria-label={`Ver cotação ${cotacao.quoteNumber}`}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#701F32] transition hover:border-[#701F32] hover:bg-[#701F32] hover:text-white"
                      >
                        <ArrowRight size={18} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-5 text-center text-xs text-slate-400">
          MSW BUSINESS · Área reservada do cliente
        </p>
      </div>
    </main>
  );
}
