
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock3,
  CreditCard,
  MapPin,
  Menu,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";

import ContaSidebar from "./ContaSidebar";

type EstadoEncomenda =
  | "PENDENTE"
  | "CONFIRMADA"
  | "EM_PREPARACAO"
  | "ENVIADA"
  | "ENTREGUE"
  | "CANCELADA";

type Encomenda = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  email: string | null;
  address: string;
  district: string | null;
  notes: string | null;
  deliveryFee: string;
  total: string;
  status: EstadoEncomenda;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string;
    productId: string | null;
    productName: string;
    quantity: number;
    unitPrice: string;
    originalUnitPrice: string | null;
    total: string;
    product: {
      image: string;
    } | null;
  }[];
  payments: {
    id: string;
    amount: string;
    currency: string;
    method: string | null;
    status: string;
    providerReference: string | null;
    paidAt: string | null;
    createdAt: string;
  }[];
};

type Props = {
  nome: string;
  email: string | null;
  telefone: string | null;
};

const estados: Record<
  EstadoEncomenda,
  { label: string; classe: string }
> = {
  PENDENTE: {
    label: "Pendente",
    classe: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  CONFIRMADA: {
    label: "Confirmada",
    classe: "bg-blue-50 text-blue-700 ring-blue-200",
  },
  EM_PREPARACAO: {
    label: "Em preparação",
    classe: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  ENVIADA: {
    label: "Enviada",
    classe: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  },
  ENTREGUE: {
    label: "Entregue",
    classe: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  CANCELADA: {
    label: "Cancelada",
    classe: "bg-rose-50 text-rose-700 ring-rose-200",
  },
};

function moeda(valor: string | number) {
  return new Intl.NumberFormat("pt-MZ", {
    style: "currency",
    currency: "MZN",
    minimumFractionDigits: 2,
  }).format(Number(valor));
}

function dataFormatada(valor: string) {
  return new Intl.DateTimeFormat("pt-MZ", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(valor));
}

export default function EncomendasCliente({
  nome,
  email,
  telefone,
}: Props) {
  const [encomendas, setEncomendas] = useState<Encomenda[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [actualizando, setActualizando] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [menuMobile, setMenuMobile] = useState(false);

  const carregarEncomendas = useCallback(async () => {
    try {
      setErro("");

      const resposta = await fetch("/api/conta/encomendas", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });

      if (resposta.status === 401) {
        window.location.href =
          "/conta/acesso?redirect=%2Fconta%2Fencomendas";
        return;
      }

      const dados = await resposta.json();

      if (!resposta.ok || !dados.success) {
        throw new Error(
          dados.message || "Não foi possível carregar as encomendas."
        );
      }

      setEncomendas(dados.encomendas ?? []);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Ocorreu um erro ao carregar as encomendas."
      );
    } finally {
      setCarregando(false);
      setActualizando(false);
    }
  }, []);

  useEffect(() => {
    void carregarEncomendas();
  }, [carregarEncomendas]);

  function actualizar() {
    setActualizando(true);
    void carregarEncomendas();
  }

  const totalEncomendado = encomendas.reduce(
    (soma, encomenda) => soma + Number(encomenda.total),
    0
  );

  const pendentes = encomendas.filter(
    (item) => item.status === "PENDENTE"
  ).length;

  const concluidas = encomendas.filter(
    (item) => item.status === "ENTREGUE"
  ).length;

  return (
    <div className="min-h-screen bg-[#F5F6F8] lg:flex">
      <ContaSidebar
        nome={nome}
        email={email ?? undefined}
        telefone={telefone ?? undefined}
      />

      <ContaSidebar
        nome={nome}
        email={email ?? undefined}
        telefone={telefone ?? undefined}
        mobile
        mobileOpen={menuMobile}
        onClose={() => setMenuMobile(false)}
      />

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuMobile(true)}
              className="rounded-xl border border-gray-200 p-2 text-[#071B2D] lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu size={21} />
            </button>

            <div>
              <p className="text-xs font-medium text-gray-400">
                A minha conta
              </p>
              <h1 className="text-lg font-bold text-[#071B2D]">
                Minhas encomendas
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={actualizar}
            disabled={actualizando || carregando}
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-[#071B2D] transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={actualizando ? "animate-spin" : ""}
            />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </header>

        <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
          <Link
            href="/conta"
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 transition hover:text-[#701F32]"
          >
            <ArrowLeft size={16} />
            Voltar ao painel
          </Link>

          <section className="rounded-2xl bg-[#071B2D] p-6 text-white sm:p-8">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm text-white/60">
                  Área do cliente
                </p>
                <h2 className="mt-1 text-2xl font-bold">
                  Acompanhe as suas compras
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">
                  Consulte os seus pedidos, acompanhe o estado de
                  processamento e verifique os pagamentos.
                </p>
              </div>

              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
                <ShoppingBag size={28} />
              </div>
            </div>
          </section>

          {erro && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <XCircle size={19} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Não foi possível carregar.</p>
                <p className="mt-1">{erro}</p>
                <button
                  type="button"
                  onClick={actualizar}
                  className="mt-2 font-bold underline"
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          )}

          {carregando ? (
            <div className="grid gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-2xl bg-white"
                />
              ))}
              <div className="h-64 animate-pulse rounded-2xl bg-white sm:col-span-3" />
            </div>
          ) : (
            <>
              <section className="grid gap-4 sm:grid-cols-3">
                <Resumo
                  titulo="Total de encomendas"
                  valor={String(encomendas.length)}
                  icone={<Package size={20} />}
                />
                <Resumo
                  titulo="Pendentes"
                  valor={String(pendentes)}
                  icone={<Clock3 size={20} />}
                />
                <Resumo
                  titulo="Entregues"
                  valor={String(concluidas)}
                  icone={<Truck size={20} />}
                />
              </section>

              <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="text-lg font-bold text-[#071B2D]">
                      Histórico de compras
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {encomendas.length} encomenda(s) registada(s)
                    </p>
                  </div>

                  <div className="text-sm text-gray-500">
                    Valor total:{" "}
                    <strong className="text-[#071B2D]">
                      {moeda(totalEncomendado)}
                    </strong>
                  </div>
                </div>

                {encomendas.length === 0 ? (
                  <div className="flex flex-col items-center py-14 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                      <ShoppingBag size={28} />
                    </div>
                    <h4 className="mt-4 font-bold text-[#071B2D]">
                      Ainda não tem encomendas
                    </h4>
                    <p className="mt-2 max-w-sm text-sm text-gray-500">
                      Quando efectuar uma compra com esta conta, ela
                      aparecerá aqui.
                    </p>
                    <Link
                      href="/produtos"
                      className="mt-5 rounded-xl bg-[#701F32] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#571727]"
                    >
                      Explorar produtos
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {encomendas.map((encomenda) => {
                      const estado =
                        estados[encomenda.status] ?? estados.PENDENTE;

                      const expandida = aberta === encomenda.id;

                      return (
                        <article
                          key={encomenda.id}
                          className="overflow-hidden rounded-xl border border-gray-200"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setAberta(
                                expandida ? null : encomenda.id
                              )
                            }
                            className="flex w-full flex-col gap-4 p-4 text-left transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#071B2D]/5 text-[#071B2D]">
                                <Package size={21} />
                              </div>

                              <div className="min-w-0">
                                <p className="font-bold text-[#071B2D]">
                                  #{encomenda.orderNumber}
                                </p>
                                <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                                  <CalendarDays size={13} />
                                  {dataFormatada(encomenda.createdAt)}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                  {encomenda.items.length} tipo(s) de produto
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-4 sm:justify-end">
                              <div className="sm:text-right">
                                <p className="font-bold text-[#071B2D]">
                                  {moeda(encomenda.total)}
                                </p>
                                <span
                                  className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${estado.classe}`}
                                >
                                  {estado.label}
                                </span>
                              </div>

                              {expandida ? (
                                <ChevronUp size={19} className="text-gray-400" />
                              ) : (
                                <ChevronDown size={19} className="text-gray-400" />
                              )}
                            </div>
                          </button>

                          {expandida && (
                            <div className="space-y-5 border-t border-gray-100 bg-gray-50/70 p-4 sm:p-5">
                              <div>
                                <h4 className="mb-3 text-sm font-bold text-[#071B2D]">
                                  Produtos encomendados
                                </h4>

                                <div className="space-y-3">
                                  {encomenda.items.map((item) => (
                                    <div
                                      key={item.id}
                                      className="flex items-center gap-3 rounded-xl bg-white p-3"
                                    >
                                      {item.product?.image ? (
                                        <img
                                          src={item.product.image}
                                          alt={item.productName}
                                          className="h-14 w-14 rounded-lg border border-gray-100 object-cover"
                                        />
                                      ) : (
                                        <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-gray-100 text-gray-400">
                                          <Package size={22} />
                                        </div>
                                      )}

                                      <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-[#071B2D]">
                                          {item.productName}
                                        </p>
                                        <p className="mt-1 text-xs text-gray-500">
                                          {item.quantity} × {moeda(item.unitPrice)}
                                        </p>
                                      </div>

                                      <p className="shrink-0 text-sm font-bold text-[#071B2D]">
                                        {moeda(item.total)}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="grid gap-4 md:grid-cols-2">
                                <div className="rounded-xl bg-white p-4">
                                  <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#071B2D]">
                                    <MapPin size={16} />
                                    Entrega
                                  </h4>
                                  <p className="text-sm text-gray-600">
                                    {encomenda.address}
                                  </p>
                                  {encomenda.district && (
                                    <p className="mt-1 text-sm text-gray-500">
                                      {encomenda.district}
                                    </p>
                                  )}
                                  <p className="mt-3 text-xs text-gray-500">
                                    Taxa de entrega:{" "}
                                    <strong className="text-[#071B2D]">
                                      {moeda(encomenda.deliveryFee)}
                                    </strong>
                                  </p>
                                  {encomenda.notes && (
                                    <p className="mt-2 text-xs text-gray-500">
                                      Observações: {encomenda.notes}
                                    </p>
                                  )}
                                </div>

                                <div className="rounded-xl bg-white p-4">
                                  <h4 className="mb-3 text-sm font-bold text-[#071B2D]">
                                    Resumo financeiro
                                  </h4>
                                  <div className="flex justify-between text-sm text-gray-500">
                                    <span>Taxa de entrega</span>
                                    <span>{moeda(encomenda.deliveryFee)}</span>
                                  </div>
                                  <div className="mt-3 flex justify-between border-t border-gray-100 pt-3 text-sm font-bold text-[#071B2D]">
                                    <span>Total da encomenda</span>
                                    <span>{moeda(encomenda.total)}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="rounded-xl bg-white p-4">
                                <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#071B2D]">
                                  <CreditCard size={16} />
                                  Pagamentos
                                </h4>

                                {encomenda.payments.length === 0 ? (
                                  <p className="text-sm text-gray-500">
                                    Ainda não existem pagamentos registados
                                    para esta encomenda.
                                  </p>
                                ) : (
                                  <div className="space-y-3">
                                    {encomenda.payments.map((pagamento) => (
                                      <div
                                        key={pagamento.id}
                                        className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                                      >
                                        <div>
                                          <p className="text-sm font-semibold text-[#071B2D]">
                                            {pagamento.method || "Método não indicado"}
                                          </p>
                                          <p className="mt-1 text-xs text-gray-500">
                                            {dataFormatada(pagamento.createdAt)}
                                          </p>
                                          {pagamento.providerReference && (
                                            <p className="mt-1 text-xs text-gray-400">
                                              Referência: {pagamento.providerReference}
                                            </p>
                                          )}
                                        </div>

                                        <div className="text-right">
                                          <p className="text-sm font-bold text-[#071B2D]">
                                            {moeda(pagamento.amount)}
                                          </p>
                                          <p className="mt-1 text-xs text-gray-500">
                                            {pagamento.status}
                                          </p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Resumo({
  titulo,
  valor,
  icone,
}: {
  titulo: string;
  valor: string;
  icone: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{titulo}</p>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#701F32]/5 text-[#701F32]">
          {icone}
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold text-[#071B2D]">{valor}</p>
    </div>
  );
}
