import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  UserRound,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";

export const instant = false;

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

function formatarMoeda(valor: number, moeda = "MZN") {
  return new Intl.NumberFormat("pt-MZ", {
    style: "currency",
    currency: moeda,
    minimumFractionDigits: 2,
  }).format(valor);
}

function formatarData(data: Date | null) {
  if (!data) return "Não definida";

  return new Intl.DateTimeFormat("pt-MZ", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
}

function obterEstado(estado: string) {
  const estados: Record<
    string,
    { label: string; classe: string; descricao: string }
  > = {
    RASCUNHO: {
      label: "Em preparação",
      classe: "bg-slate-100 text-slate-700",
      descricao: "A cotação ainda está em preparação.",
    },
    EMITIDA: {
      label: "Emitida",
      classe: "bg-blue-100 text-blue-700",
      descricao: "A cotação foi emitida e aguarda acompanhamento.",
    },
    ACEITE: {
      label: "Aceite",
      classe: "bg-emerald-100 text-emerald-700",
      descricao: "A cotação foi aceite.",
    },
    REJEITADA: {
      label: "Rejeitada",
      classe: "bg-red-100 text-red-700",
      descricao: "A cotação foi rejeitada.",
    },
    EXPIRADA: {
      label: "Expirada",
      classe: "bg-amber-100 text-amber-700",
      descricao: "O prazo de validade desta cotação terminou.",
    },
  };

  return (
    estados[estado] ?? {
      label: estado,
      classe: "bg-slate-100 text-slate-700",
      descricao: "Consulte o estado da sua cotação.",
    }
  );
}

export default async function CotacaoDetalhePage({
  params,
}: PageProps) {
  await connection();

  const { id } = await params;

  const sessao = await getClientSession();

  if (!sessao) {
    redirect(
      `/conta/acesso?redirect=${encodeURIComponent(
        `/conta/cotacoes/${id}`
      )}`
    );
  }

  const cliente = await prisma.user.findFirst({
    where: {
      id: sessao.userId,
      role: "CLIENTE",
      active: true,
    },
    select: {
      id: true,
    },
  });

  if (!cliente) {
    redirect("/conta/acesso");
  }

  const cotacao = await prisma.quotation.findFirst({
    where: {
      id,
      userId: cliente.id,
    },
    select: {
      id: true,
      quoteNumber: true,
      customerName: true,
      customerType: true,
      company: true,
      phone: true,
      email: true,
      nuit: true,
      address: true,
      subtotalOriginal: true,
      discountTotal: true,
      total: true,
      currency: true,
      status: true,
      notes: true,
      validUntil: true,
      createdAt: true,
      updatedAt: true,
      items: {
        select: {
          id: true,
          productId: true,
          productName: true,
          productImage: true,
          quantity: true,
          originalUnitPrice: true,
          unitPrice: true,
          total: true,
        },
        orderBy: {
          productName: "asc",
        },
      },
    },
  });

  if (!cotacao) {
    notFound();
  }

  const estado = obterEstado(cotacao.status);

  const subtotal = Number(cotacao.subtotalOriginal);
  const desconto = Number(cotacao.discountTotal);
  const total = Number(cotacao.total);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* NAVEGAÇÃO */}
        <Link
          href="/conta/cotacoes"
          className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#701F32]"
        >
          <ArrowLeft size={17} />
          Voltar às minhas cotações
        </Link>

        {/* CABEÇALHO */}
        <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#701F32]/10 text-[#701F32]">
              <FileText size={24} />
            </div>

            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Detalhes da cotação
            </p>

            <h1 className="mt-1 text-2xl font-black tracking-tight text-[#071B2D] sm:text-3xl">
              {cotacao.quoteNumber}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Criada em {formatarData(cotacao.createdAt)}
            </p>
          </div>

          <span
            className={`inline-flex w-fit items-center rounded-full px-4 py-2 text-sm font-bold ${estado.classe}`}
          >
            {estado.label}
          </span>
        </div>

        {/* ESTADO DA COTAÇÃO */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 text-[#701F32]">
              {cotacao.status === "ACEITE" ? (
                <CheckCircle2 size={22} />
              ) : (
                <Clock3 size={22} />
              )}
            </div>

            <div>
              <h2 className="font-bold text-[#071B2D]">
                Estado da cotação
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                {estado.descricao}
              </p>

              {cotacao.validUntil && (
                <p className="mt-2 text-xs text-slate-500">
                  Validade: {formatarData(cotacao.validUntil)}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* DADOS DO CLIENTE */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <UserRound className="text-[#701F32]" size={21} />
            <h2 className="font-bold text-[#071B2D]">
              Dados do cliente
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-xs text-slate-400">Nome</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {cotacao.customerName}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Tipo de cliente</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {cotacao.customerType === "COMPANY"
                  ? "Empresa"
                  : "Pessoa individual"}
              </p>
            </div>

            {cotacao.company && (
              <div>
                <p className="text-xs text-slate-400">Empresa</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {cotacao.company}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs text-slate-400">Telefone</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Phone size={15} className="text-slate-400" />
                {cotacao.phone}
              </p>
            </div>

            {cotacao.email && (
              <div>
                <p className="text-xs text-slate-400">Email</p>
                <p className="mt-1 flex items-center gap-2 break-all text-sm font-semibold text-slate-800">
                  <Mail size={15} className="shrink-0 text-slate-400" />
                  {cotacao.email}
                </p>
              </div>
            )}

            {cotacao.nuit && (
              <div>
                <p className="text-xs text-slate-400">NUIT</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {cotacao.nuit}
                </p>
              </div>
            )}

            {cotacao.address && (
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-xs text-slate-400">Endereço</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <MapPin size={15} className="shrink-0 text-slate-400" />
                  {cotacao.address}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ARTIGOS */}
        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <Package className="text-[#701F32]" size={21} />
            <div>
              <h2 className="font-bold text-[#071B2D]">
                Artigos da cotação
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {cotacao.items.length}{" "}
                {cotacao.items.length === 1 ? "artigo" : "artigos"}
              </p>
            </div>
          </div>

          {cotacao.items.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Esta cotação não possui artigos registados.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {cotacao.items.map((artigo) => (
                <div
                  key={artigo.id}
                  className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    {artigo.productImage ? (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={artigo.productImage}
                          alt={artigo.productName}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                        <Package size={25} />
                      </div>
                    )}

                    <div className="min-w-0">
                      <h3 className="font-semibold text-[#071B2D]">
                        {artigo.productName}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        Quantidade: {artigo.quantity}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Preço unitário:{" "}
                        {formatarMoeda(
                          Number(artigo.unitPrice),
                          cotacao.currency
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-xs text-slate-400">
                      Total do artigo
                    </p>
                    <p className="mt-1 font-bold text-[#071B2D]">
                      {formatarMoeda(
                        Number(artigo.total),
                        cotacao.currency
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* RESUMO FINANCEIRO */}
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 font-bold text-[#071B2D]">
            Resumo financeiro
          </h2>

          <div className="ml-auto max-w-md space-y-4">
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-slate-500">
                Subtotal original
              </span>
              <span className="font-semibold text-slate-700">
                {formatarMoeda(subtotal, cotacao.currency)}
              </span>
            </div>

            {desconto > 0 && (
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-red-600">
                  Desconto aplicado
                </span>
                <span className="font-semibold text-red-600">
                  - {formatarMoeda(desconto, cotacao.currency)}
                </span>
              </div>
            )}

            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-bold text-[#071B2D]">
                  Total da cotação
                </span>
                <span className="text-xl font-black text-[#701F32]">
                  {formatarMoeda(total, cotacao.currency)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* OBSERVAÇÕES */}
        {cotacao.notes && (
          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-3 font-bold text-[#071B2D]">
              Observações
            </h2>
            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {cotacao.notes}
            </p>
          </section>
        )}

        {/* DATAS */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 font-bold text-[#071B2D]">
            Informação do registo
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-400">
                Data de criação
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-700">
                <CalendarDays size={15} className="text-slate-400" />
                {formatarData(cotacao.createdAt)}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">
                Última actualização
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-700">
                <Clock3 size={15} className="text-slate-400" />
                {formatarData(cotacao.updatedAt)}
              </p>
            </div>
          </div>
        </section>

        {/* VOLTAR */}
        <div className="flex flex-wrap gap-3">
          <Link
            href="/conta/cotacoes"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-[#701F32] hover:text-[#701F32]"
          >
            <ArrowLeft size={17} />
            Voltar às cotações
          </Link>

          <Link
            href="/conta"
            className="inline-flex items-center gap-2 rounded-xl bg-[#071B2D] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#102d46]"
          >
            Minha conta
          </Link>
        </div>

        <p className="mt-8 text-center text-xs text-slate-400">
          MSW BUSINESS · Área reservada do cliente
        </p>
      </div>
    </main>
  );
}
