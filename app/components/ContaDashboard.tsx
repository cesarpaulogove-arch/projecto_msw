"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Menu,
  RefreshCw,
  UserRound,
  CalendarDays,
  Mail,
  Phone,
  ShoppingBag,
  ArrowRight,
  Clock3,
  Activity,
  AlertCircle,
  FileText,
  Package,
} from "lucide-react";

import ContaSidebar from "./ContaSidebar";
import ContaResumo from "./ContaResumo";

// =====================================================
// TIPOS
// =====================================================

type Cliente = {
  id: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  dataRegisto: string;
  ultimaActualizacao: string;
};

type Resumo = {
  totalEncomendas: number;
  encomendasPendentes: number;
  encomendasConcluidas: number;
  encomendasCanceladas: number;
  totalFavoritos: number;
  totalArtigosCarrinho: number;

  totalCotacoes: number;
  cotacoesPendentes: number;
  cotacoesAceites: number;
  cotacoesRejeitadas: number;
};

type Encomenda = {
  id: string;
  orderNumber: string;
  total: number;
  status: string;
  createdAt: string;
};

type Pagamento = {
  id: string;
  encomenda: string;
  valor: number;
  moeda: string;
  metodo: string | null;
  estado: string;
  dataPagamento: string | null;
  dataRegisto: string;
};

type Actividade = {
  id: string;
  action: string;
  description: string;
  createdAt: string;
};

type ArtigoCotacao = {
  id: string;
  produtoId: string | null;
  nome: string;
  imagem: string | null;
  quantidade: number;
  precoOriginal: number;
  precoUnitario: number;
  total: number;
};

type Cotacao = {
  id: string;
  referencia: string;

  cliente: {
    nome: string;
    tipo: "INDIVIDUAL" | "COMPANY";
    empresa: string | null;
    telefone: string;
    email: string | null;
    nuit: string | null;
    endereco: string | null;
  };

  valores: {
    subtotalOriginal: number;
    desconto: number;
    total: number;
    moeda: string;
  };

  estado: string;
  observacoes: string | null;
  validade: string | null;
  dataCriacao: string;
  ultimaActualizacao: string;

  artigos: ArtigoCotacao[];
};

type DadosConta = {
  success: boolean;
  cliente: Cliente;
  resumo: Resumo;

  historicos: {
    encomendas: Encomenda[];
    pagamentos: Pagamento[];
    actividades: Actividade[];
    cotacoes: Cotacao[];
  };
};

// =====================================================
// FUNÇÕES AUXILIARES
// =====================================================

function formatarData(data: string | null) {
  if (!data) return "—";

  const dataConvertida = new Date(data);

  if (Number.isNaN(dataConvertida.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("pt-MZ", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dataConvertida);
}

function formatarMoeda(valor: number) {
  return new Intl.NumberFormat("pt-MZ", {
    style: "currency",
    currency: "MZN",
    minimumFractionDigits: 2,
  }).format(valor);
}

function estadoEncomenda(status: string) {
  const estados: Record<string, string> = {
    PENDENTE: "Pendente",
    CONFIRMADA: "Confirmada",
    EM_PREPARACAO: "Em preparação",
    ENVIADA: "Enviada",
    ENTREGUE: "Entregue",
    CANCELADA: "Cancelada",
  };

  return estados[status] || status;
}

function corEstado(status: string) {
  if (["ENTREGUE", "ACEITE", "PAGO"].includes(status)) {
    return "bg-emerald-50 text-emerald-700";
  }

  if (["CANCELADA", "REJEITADA", "FALHOU"].includes(status)) {
    return "bg-red-50 text-red-700";
  }

  if (["PENDENTE", "RASCUNHO", "PROCESSANDO"].includes(status)) {
    return "bg-amber-50 text-amber-700";
  }

  if (status === "EXPIRADA") {
    return "bg-gray-100 text-gray-600";
  }

  return "bg-blue-50 text-blue-700";
}

function estadoCotacao(status: string) {
  const estados: Record<string, string> = {
    RASCUNHO: "Em preparação",
    EMITIDA: "Emitida",
    ACEITE: "Aceite",
    REJEITADA: "Rejeitada",
    EXPIRADA: "Expirada",
  };

  return estados[status] || status;
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function ContaDashboard() {
  const [dados, setDados] = useState<DadosConta | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [menuMobile, setMenuMobile] = useState(false);

  // =====================================================
  // CARREGAR DADOS DA CONTA
  // =====================================================

  const carregarDados = useCallback(async () => {
    setErro("");

    try {
      const response = await fetch("/api/conta", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const resultado = await response.json().catch(() => null);

      if (response.status === 401) {
        window.location.href = "/conta/acesso?redirect=%2Fconta";
        return;
      }

      if (!response.ok || !resultado?.success) {
        throw new Error(
          resultado?.message ||
            resultado?.error ||
            "Não foi possível carregar os dados da conta."
        );
      }

      setDados(resultado as DadosConta);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Ocorreu um erro ao carregar a conta."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregarDados();
  }, [carregarDados]);

  // =====================================================
  // CARREGAMENTO
  // =====================================================

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-5">
        <div className="mx-auto max-w-[1500px] space-y-6">
          <div className="h-8 w-52 animate-pulse rounded bg-gray-200" />

          <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
            <div className="hidden min-h-[600px] animate-pulse rounded-2xl bg-gray-200 lg:block" />

            <div className="space-y-5">
              <div className="h-40 animate-pulse rounded-2xl bg-gray-200" />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-32 animate-pulse rounded-2xl bg-gray-200"
                  />
                ))}
              </div>

              <div className="h-64 animate-pulse rounded-2xl bg-gray-200" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  // =====================================================
  // ERRO
  // =====================================================

  if (erro || !dados) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-5">
        <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertCircle size={27} />
          </div>

          <h1 className="mt-5 text-xl font-bold text-[#071B2D]">
            Não foi possível carregar a conta
          </h1>

          <p className="mt-2 text-sm text-gray-500">{erro}</p>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void carregarDados();
            }}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#071B2D] px-5 py-3 text-sm font-bold text-white hover:bg-cyan-800"
          >
            <RefreshCw size={17} />
            Tentar novamente
          </button>
        </div>
      </main>
    );
  }

  // =====================================================
  // DADOS
  // =====================================================

  const { cliente, resumo, historicos } = dados;

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">

        {/* CABEÇALHO */}

        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#701F32]">
              MSW BUSINESS
            </p>

            <h1 className="mt-1 text-2xl font-black text-[#071B2D]">
              Minha conta
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void carregarDados();
            }}
            aria-label="Actualizar dados"
            className="rounded-xl border border-gray-200 bg-white p-3 text-gray-600 transition hover:bg-gray-100"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {/* ESTRUTURA PRINCIPAL */}

        <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">

          {/* MENU DO CLIENTE */}

          <ContaSidebar
            nome={cliente.nome}
            email={cliente.email}
            telefone={cliente.telefone}
            mobileOpen={menuMobile}
            onClose={() => setMenuMobile(false)}
          />

          {/* CONTEÚDO PRINCIPAL */}

          <div className="min-w-0 space-y-6">

            {/* MENU MOBILE */}

            <div className="flex items-center justify-between lg:hidden">
              <span className="text-sm font-semibold text-gray-600">
                Área do cliente
              </span>

              <button
                type="button"
                onClick={() => setMenuMobile(true)}
                className="flex items-center gap-2 rounded-xl bg-[#071B2D] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Menu size={18} />
                Menu
              </button>
            </div>

            {/* BOAS-VINDAS */}

            <section className="overflow-hidden rounded-2xl bg-[#071B2D] p-6 text-white shadow-sm sm:p-8">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-medium text-gray-300">
                    Bem-vindo à tua área pessoal
                  </p>

                  <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                    Olá, {cliente.nome.split(" ")[0]}!
                  </h2>

                  <p className="mt-3 max-w-xl text-sm leading-6 text-gray-300">
                    Aqui podes acompanhar as tuas encomendas, consultar
                    cotações, verificar pagamentos e gerir as informações
                    da tua conta.
                  </p>
                </div>

                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#701F32] text-2xl font-black">
                  {cliente.nome.charAt(0).toUpperCase()}
                </div>
              </div>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/conta/encomendas"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#071B2D] transition hover:bg-gray-100"
                >
                  <ShoppingBag size={17} />
                  Ver encomendas
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/conta/cotacoes"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <FileText size={17} />
                  Ver cotações
                </Link>

                <Link
                  href="/conta/perfil"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <UserRound size={17} />
                  Gerir perfil
                </Link>
              </div>
            </section>

            {/* DADOS PESSOAIS */}

            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#071B2D]">
                    Os meus dados
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    Informações associadas à tua conta.
                  </p>
                </div>

                <Link
                  href="/conta/perfil"
                  className="text-xs font-bold text-[#701F32] hover:underline"
                >
                  Editar dados
                </Link>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

                <div className="flex items-start gap-3">
                  <UserRound size={19} className="mt-0.5 text-[#701F32]" />

                  <div className="min-w-0">
                    <p className="text-xs text-gray-400">Nome completo</p>
                    <p className="mt-1 break-words text-sm font-semibold text-gray-800">
                      {cliente.nome}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail size={19} className="mt-0.5 text-[#701F32]" />

                  <div className="min-w-0">
                    <p className="text-xs text-gray-400">Email</p>
                    <p className="mt-1 break-all text-sm font-semibold text-gray-800">
                      {cliente.email || "Não indicado"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone size={19} className="mt-0.5 text-[#701F32]" />

                  <div>
                    <p className="text-xs text-gray-400">Telefone</p>
                    <p className="mt-1 text-sm font-semibold text-gray-800">
                      {cliente.telefone || "Não indicado"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CalendarDays size={19} className="mt-0.5 text-[#701F32]" />

                  <div>
                    <p className="text-xs text-gray-400">Data de registo</p>
                    <p className="mt-1 text-sm font-semibold text-gray-800">
                      {formatarData(cliente.dataRegisto)}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* RESUMO DA CONTA */}

            <ContaResumo resumo={resumo} />

            {/* =================================================
                COTAÇÕES RECENTES
            ================================================= */}

            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <FileText size={20} className="text-[#701F32]" />

                    <h2 className="text-lg font-bold text-[#071B2D]">
                      Cotações recentes
                    </h2>
                  </div>

                  <p className="mt-1 text-sm text-gray-500">
                    Acompanha os pedidos de cotação dos teus produtos.
                  </p>
                </div>

                <Link
                  href="/conta/cotacoes"
                  className="inline-flex shrink-0 items-center gap-2 text-xs font-bold text-[#701F32] hover:underline"
                >
                  Ver histórico completo
                  <ArrowRight size={15} />
                </Link>
              </div>

              {historicos.cotacoes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 px-5 py-10 text-center">
                  <FileText
                    size={30}
                    className="mx-auto text-gray-300"
                  />

                  <p className="mt-3 text-sm font-semibold text-gray-700">
                    Ainda não tens cotações.
                  </p>

                  <p className="mt-1 text-xs text-gray-400">
                    Quando solicitares uma cotação, ela aparecerá aqui.
                  </p>

                  <Link
                    href="/produtos"
                    className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#701F32] hover:underline"
                  >
                    Explorar produtos
                    <ArrowRight size={16} />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {historicos.cotacoes.slice(0, 5).map((cotacao) => (
                    <div
                      key={cotacao.id}
                      className="rounded-xl border border-gray-100 p-4 transition hover:border-gray-200 hover:bg-gray-50"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#071B2D]">
                              {cotacao.referencia}
                            </span>

                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${corEstado(cotacao.estado)}`}
                            >
                              {estadoCotacao(cotacao.estado)}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays size={13} />
                              {formatarData(cotacao.dataCriacao)}
                            </span>

                            <span className="inline-flex items-center gap-1.5">
                              <Package size={13} />
                              {cotacao.artigos.reduce(
                                (total, artigo) => total + artigo.quantidade,
                                0
                              )}{" "}
                              artigo(s)
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <div className="sm:text-right">
                            <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                              Valor da cotação
                            </p>

                            <p className="mt-1 text-base font-black text-[#071B2D]">
                              {formatarMoeda(cotacao.valores.total)}
                            </p>
                          </div>

                          <Link
                            href={`/conta/cotacoes/${cotacao.id}`}
                            aria-label={`Consultar cotação ${cotacao.referencia}`}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 text-[#701F32] transition hover:bg-[#701F32] hover:text-white"
                          >
                            <ArrowRight size={17} />
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* =================================================
                ENCOMENDAS RECENTES
            ================================================= */}

            <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#071B2D]">
                    Encomendas recentes
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    Consulta o estado das tuas últimas compras.
                  </p>
                </div>

                <Link
                  href="/conta/encomendas"
                  className="shrink-0 text-xs font-bold text-[#701F32] hover:underline"
                >
                  Ver todas
                </Link>
              </div>

              {historicos.encomendas.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 px-5 py-10 text-center">
                  <ShoppingBag size={30} className="mx-auto text-gray-300" />

                  <p className="mt-3 text-sm font-semibold text-gray-700">
                    Ainda não tens encomendas.
                  </p>

                  <p className="mt-1 text-xs text-gray-400">
                    As tuas compras aparecerão aqui.
                  </p>

                  <Link
                    href="/produtos"
                    className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#701F32] hover:underline"
                  >
                    Explorar produtos
                    <ArrowRight size={16} />
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[580px] text-left">
                    <thead>
                      <tr className="border-b border-gray-100 text-xs text-gray-400">
                        <th className="pb-3 font-semibold">Encomenda</th>
                        <th className="pb-3 font-semibold">Data</th>
                        <th className="pb-3 font-semibold">Total</th>
                        <th className="pb-3 font-semibold">Estado</th>
                      </tr>
                    </thead>

                    <tbody>
                      {historicos.encomendas.slice(0, 5).map((encomenda) => (
                        <tr
                          key={encomenda.id}
                          className="border-b border-gray-50 last:border-0"
                        >
                          <td className="py-4 text-sm font-bold text-[#071B2D]">
                            {encomenda.orderNumber}
                          </td>

                          <td className="py-4 text-xs text-gray-500">
                            {formatarData(encomenda.createdAt)}
                          </td>

                          <td className="py-4 text-sm font-semibold text-gray-700">
                            {formatarMoeda(encomenda.total)}
                          </td>

                          <td className="py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${corEstado(encomenda.status)}`}
                            >
                              {estadoEncomenda(encomenda.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* =================================================
                ACTIVIDADES E PAGAMENTOS
            ================================================= */}

            <div className="grid gap-6 xl:grid-cols-2">

              {/* ACTIVIDADES */}

              <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-[#071B2D]">
                      Actividade recente
                    </h2>

                    <p className="mt-1 text-xs text-gray-400">
                      Movimentos da tua conta.
                    </p>
                  </div>

                  <Activity size={19} className="text-[#701F32]" />
                </div>

                {historicos.actividades.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-400">
                    Ainda não existem actividades registadas.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {historicos.actividades.slice(0, 5).map((item) => (
                      <div key={item.id} className="flex gap-3">
                        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-[#701F32]">
                          <Clock3 size={15} />
                        </div>

                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-700">
                            {item.description}
                          </p>

                          <p className="mt-1 text-xs text-gray-400">
                            {formatarData(item.createdAt)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <Link
                  href="/conta/actividades"
                  className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#701F32] hover:underline"
                >
                  Consultar histórico
                  <ArrowRight size={15} />
                </Link>
              </section>

              {/* PAGAMENTOS */}

              <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-[#071B2D]">
                      Pagamentos recentes
                    </h2>

                    <p className="mt-1 text-xs text-gray-400">
                      Registos de pagamento das encomendas.
                    </p>
                  </div>

                  <Clock3 size={19} className="text-[#701F32]" />
                </div>

                {historicos.pagamentos.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-400">
                    Ainda não existem pagamentos registados.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {historicos.pagamentos.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-700">
                            {item.metodo || "Pagamento"}
                          </p>

                          <p className="mt-1 text-xs text-gray-400">
                            {item.encomenda} ·{" "}
                            {formatarData(
                              item.dataPagamento || item.dataRegisto
                            )}
                          </p>

                          <span
                            className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${corEstado(item.estado)}`}
                          >
                            {item.estado}
                          </span>
                        </div>

                        <p className="shrink-0 text-sm font-bold text-[#071B2D]">
                          {formatarMoeda(item.valor)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <Link
                  href="/conta/pagamentos"
                  className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#701F32] hover:underline"
                >
                  Consultar pagamentos
                  <ArrowRight size={15} />
                </Link>
              </section>
            </div>

            {/* RODAPÉ */}

            <footer className="pb-4 text-center text-xs text-gray-400">
              MSW BUSINESS · Área reservada ao cliente
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
