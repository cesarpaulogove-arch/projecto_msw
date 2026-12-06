
"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  Loader2,
  AlertCircle,
  FileText,
  User,
  Phone,
  Mail,
  MapPin,
  Building2,
  Hash,
  Tag,
  BadgePercent,
  Banknote,
} from "lucide-react";

import {
  gerarPDFCotacao,
  type DadosPDFCotacao,
} from "@/lib/gerar-pdf-cotacao";

type CustomerType = "INDIVIDUAL" | "COMPANY";

interface CotacaoItem {
  id: string;
  productName: string;
  productImage?: string | null;
  quantity: number;
  unitPrice: string | number;
  originalUnitPrice?: string | number | null;
  total: string | number;
}

interface Cotacao {
  id: string;
  quoteNumber: string;
  customerType?: CustomerType | null;
  customerName: string;
  company?: string | null;
  nuit?: string | null;
  phone: string;
  email?: string | null;
  address?: string | null;
  total: string | number;
  subtotalOriginal?: string | number | null;
  discountTotal?: string | number | null;
  currency: string;
  status: string;
  notes?: string | null;
  validUntil?: string | null;
  createdAt: string;
  items: CotacaoItem[];
}

// =====================================================
// CORES MSW BUSINESS
// =====================================================

const CORES = {
  bordo: "#5C0C23",
  cinza: "#7D7D7D",
  branco: "#FFFFFF",
};

// =====================================================
// FUNÇÕES AUXILIARES
// =====================================================

function numeroSeguro(
  valor: string | number | null | undefined
): number {
  const numero = Number(valor ?? 0);

  return Number.isFinite(numero) ? numero : 0;
}

function formatarMoeda(valor: string | number) {
  return new Intl.NumberFormat("pt-MZ", {
    style: "currency",
    currency: "MZN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeroSeguro(valor));
}

function formatarData(data?: string | null) {
  if (!data) return "—";

  const dataConvertida = new Date(data);

  if (Number.isNaN(dataConvertida.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("pt-MZ", {
    timeZone: "Africa/Maputo",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(dataConvertida);
}

function obterDadosPreco(item: CotacaoItem) {
  const precoFinal = numeroSeguro(item.unitPrice);

  const precoOriginal = Math.max(
    precoFinal,
    numeroSeguro(item.originalUnitPrice ?? item.unitPrice)
  );

  const totalFinal = numeroSeguro(item.total);

  const descontoUnitario = Math.max(
    0,
    precoOriginal - precoFinal
  );

  const temPromocao = descontoUnitario > 0;

  const descontoLinha = Math.max(
    0,
    precoOriginal * item.quantity - totalFinal
  );

  const percentagemDesconto =
    precoOriginal > 0 && temPromocao
      ? Math.round((descontoUnitario / precoOriginal) * 100)
      : 0;

  return {
    precoOriginal,
    precoFinal,
    totalFinal,
    descontoUnitario,
    descontoLinha,
    percentagemDesconto,
    temPromocao,
  };
}

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

function CotacaoConteudo() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [cotacao, setCotacao] = useState<Cotacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [aGerarPDF, setAGerarPDF] = useState(false);
  const [erroPDF, setErroPDF] = useState("");

  // =====================================================
  // CARREGAR COTAÇÃO
  // =====================================================

  useEffect(() => {
    if (!id) return;

    let ativo = true;

    async function carregarCotacao() {
      try {
        setCarregando(true);
        setErro("");

        const resposta = await fetch(`/api/quotations/${id}`, {
          cache: "no-store",
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
          throw new Error(
            dados.error || "Não foi possível carregar a cotação."
          );
        }

        if (ativo) {
          const cotacaoRecebida = dados.quotation as Cotacao;

          const customerType =
            cotacaoRecebida.customerType ??
            (cotacaoRecebida.company ? "COMPANY" : "INDIVIDUAL");

          setCotacao({
            ...cotacaoRecebida,
            customerType,
          });
        }
      } catch (error) {
        if (ativo) {
          setErro(
            error instanceof Error
              ? error.message
              : "Erro ao carregar a cotação."
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarCotacao();

    return () => {
      ativo = false;
    };
  }, [id]);

  // =====================================================
  // DESCARREGAR PDF
  // =====================================================

  async function descarregarPDF() {
    if (!cotacao || aGerarPDF) return;

    try {
      setAGerarPDF(true);
      setErroPDF("");

      const dadosPDF: DadosPDFCotacao = {
        ...cotacao,
        items: cotacao.items.map((item) => ({
          id: item.id,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          originalUnitPrice: item.originalUnitPrice,
          total: item.total,
          imageUrl: item.productImage ?? null,
        })),
      };

      await gerarPDFCotacao(dadosPDF);
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);

      setErroPDF(
        error instanceof Error
          ? error.message
          : "Não foi possível gerar o PDF."
      );
    } finally {
      setAGerarPDF(false);
    }
  }

  // =====================================================
  // IMPRIMIR
  // =====================================================

  function imprimirCotacao() {
    window.print();
  }

  // =====================================================
  // CARREGAMENTO
  // =====================================================

  if (carregando) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2
          className="h-8 w-8 animate-spin"
          style={{ color: CORES.bordo }}
        />
      </div>
    );
  }

  // =====================================================
  // ERRO
  // =====================================================

  if (erro || !cotacao) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 text-center">
        <AlertCircle className="mb-4 h-12 w-12 text-red-500" />

        <h1 className="text-xl font-bold text-slate-900">
          Cotação não encontrada
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          {erro || "Não foi possível localizar esta cotação."}
        </p>

        <Link
          href="/"
          className="mt-6 rounded-lg px-5 py-3 text-sm font-semibold text-white"
          style={{ backgroundColor: CORES.bordo }}
        >
          Voltar à página inicial
        </Link>
      </div>
    );
  }

  // =====================================================
  // DADOS DA COTAÇÃO
  // =====================================================

  const isCompany = cotacao.customerType === "COMPANY";

  const subtotalOriginalCalculado = cotacao.items.reduce(
    (soma, item) =>
      soma +
      numeroSeguro(
        item.originalUnitPrice ?? item.unitPrice
      ) * item.quantity,
    0
  );

  const subtotalOriginalInformado = numeroSeguro(
    cotacao.subtotalOriginal
  );

  const subtotalOriginal =
    subtotalOriginalInformado > 0
      ? subtotalOriginalInformado
      : subtotalOriginalCalculado;

  const descontoTotalInformado = numeroSeguro(
    cotacao.discountTotal
  );

  const descontoTotal =
    descontoTotalInformado > 0
      ? descontoTotalInformado
      : Math.max(
          0,
          subtotalOriginal - numeroSeguro(cotacao.total)
        );

  const totalPromocional = numeroSeguro(cotacao.total);

  const quantidadeProdutosPromocionais = cotacao.items.filter(
    (item) => obterDadosPreco(item).temPromocao
  ).length;

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-5xl">

        {/* NAVEGAÇÃO E BOTÕES */}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium transition hover:opacity-75"
            style={{ color: CORES.bordo }}
          >
            <ArrowLeft size={18} />
            Voltar à loja
          </Link>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={descarregarPDF}
              disabled={aGerarPDF}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: CORES.bordo }}
            >
              {aGerarPDF ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <FileText size={18} />
              )}

              {aGerarPDF ? "A gerar PDF..." : "Descarregar PDF"}
            </button>

            <button
              type="button"
              onClick={imprimirCotacao}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              style={{ backgroundColor: CORES.cinza }}
            >
              <Printer size={18} />
              Imprimir / Guardar PDF
            </button>
          </div>
        </div>

        {/* ERRO PDF */}

        {erroPDF && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 print:hidden">
            <AlertCircle size={18} className="shrink-0" />
            <span>{erroPDF}</span>
          </div>
        )}

        {/* DOCUMENTO DA COTAÇÃO */}

        <article className="overflow-hidden rounded-xl bg-white shadow-sm print:rounded-none print:shadow-none">

          {/* CABEÇALHO */}

          <header
            className="border-b-4 p-6 text-white sm:p-8"
            style={{
              backgroundColor: CORES.bordo,
              borderColor: CORES.cinza,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-6">

              <div className="flex min-w-0 items-center">
                <Image
                  src="/msw_logo.png"
                  alt="MSW BUSINESS"
                  width={400}
                  height={160}
                  priority
                  unoptimized
                  className="h-auto w-[190px] object-contain sm:w-[230px]"
                />
              </div>

              <div className="text-left sm:text-right">
                <div className="flex items-center gap-2 sm:justify-end">
                  <FileText size={22} />
                  <span className="text-xl font-bold">
                    COTAÇÃO
                  </span>
                </div>

                <p className="mt-2 text-sm text-white/90">
                  Nº {cotacao.quoteNumber}
                </p>

                <p className="mt-1 text-sm text-white/90">
                  Emissão: {formatarData(cotacao.createdAt)}
                </p>

                <p className="mt-1 text-sm text-white/90">
                  Validade: {formatarData(cotacao.validUntil)}
                </p>
              </div>

            </div>
          </header>

          {/* CONTEÚDO */}

          <div className="space-y-8 p-6 sm:p-8">

            {/* CLIENTE E ESTABELECIMENTO */}

            <section className="grid gap-8 sm:grid-cols-2">

              {/* CLIENTE */}

              <div>
                <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
                  <User
                    size={18}
                    style={{ color: CORES.bordo }}
                  />
                  Dados do cliente
                </h2>

                <div className="space-y-3 text-sm text-slate-600">
                  <p>
                    <span className="font-medium text-slate-500">
                      Tipo de cliente:
                    </span>{" "}
                    <span className="font-semibold text-slate-900">
                      {isCompany ? "Empresa" : "Pessoa individual"}
                    </span>
                  </p>

                  <p className="font-semibold text-slate-900">
                    {cotacao.customerName}
                  </p>

                  {isCompany && cotacao.company && (
                    <p className="flex items-center gap-2">
                      <Building2
                        size={15}
                        className="shrink-0"
                        style={{ color: CORES.cinza }}
                      />
                      Empresa: {cotacao.company}
                    </p>
                  )}

                  {isCompany && cotacao.nuit && (
                    <p className="flex items-center gap-2">
                      <Hash
                        size={15}
                        className="shrink-0"
                        style={{ color: CORES.cinza }}
                      />
                      NUIT: {cotacao.nuit}
                    </p>
                  )}

                  <p className="flex items-center gap-2">
                    <Phone size={15} className="shrink-0" />
                    {cotacao.phone}
                  </p>

                  {cotacao.email && (
                    <p className="flex items-center gap-2 break-all">
                      <Mail size={15} className="shrink-0" />
                      {cotacao.email}
                    </p>
                  )}

                  {cotacao.address && (
                    <p className="flex items-center gap-2">
                      <MapPin size={15} className="shrink-0" />
                      {cotacao.address}
                    </p>
                  )}
                </div>
              </div>

              {/* INFORMAÇÃO DA EMPRESA */}

              <div>
                <h2 className="mb-4 font-bold text-slate-900 sm:text-right">
                  MSW BUSINESS, LDA
                </h2>

                <div className="space-y-3 text-sm text-slate-600 sm:text-right">
                  <p className="flex items-center gap-2 sm:justify-end">
                    <Phone size={15} className="shrink-0" />
                    (+258) 844690449
                  </p>

                  <p className="flex items-center gap-2 sm:justify-end">
                    <Hash size={15} className="shrink-0" />
                    NUIT: 401620664
                  </p>

                  <p className="flex items-center gap-2 sm:justify-end">
                    <MapPin size={15} className="shrink-0" />
                    Alto-Maé, Maputo – Moçambique
                  </p>
                </div>
              </div>

            </section>

            {/* PRODUTOS E SERVIÇOS */}

            <section>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="text-lg font-bold"
                  style={{ color: CORES.bordo }}
                >
                  Produtos e serviços
                </h2>

                {quantidadeProdutosPromocionais > 0 && (
                  <span
                    className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold"
                    style={{
                      backgroundColor: "#F3E8EC",
                      color: CORES.bordo,
                    }}
                  >
                    <BadgePercent size={15} />
                    {quantidadeProdutosPromocionais} produto(s) com desconto
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[720px] text-left text-sm">

                  <thead>
                    <tr
                      className="border-b text-xs uppercase"
                      style={{
                        backgroundColor: CORES.bordo,
                        color: CORES.branco,
                        borderColor: CORES.cinza,
                      }}
                    >
                      <th className="px-3 py-3">Produto</th>
                      <th className="px-3 py-3 text-center">Qtd.</th>
                      <th className="px-3 py-3 text-right">
                        Preço unitário
                      </th>
                      <th className="px-3 py-3 text-right">
                        Desconto
                      </th>
                      <th className="px-3 py-3 text-right">
                        Total final
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {cotacao.items.map((item) => {
                      const preco = obterDadosPreco(item);

                      return (
                        <tr
                          key={item.id}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="px-3 py-4">
                            <div className="flex items-center gap-3">
                              {item.productImage ? (
                                <Image
                                  src={item.productImage}
                                  alt={item.productName}
                                  width={48}
                                  height={48}
                                  className="h-12 w-12 rounded-md object-contain"
                                  unoptimized
                                />
                              ) : (
                                <div className="flex h-12 w-12 items-center justify-center rounded-md bg-slate-100">
                                  <FileText
                                    size={20}
                                    className="text-slate-400"
                                  />
                                </div>
                              )}

                              <div>
                                <p className="font-medium text-slate-900">
                                  {item.productName}
                                </p>

                                {preco.temPromocao && (
                                  <span
                                    className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold uppercase"
                                    style={{
                                      backgroundColor: "#F3E8EC",
                                      color: CORES.bordo,
                                    }}
                                  >
                                    <Tag size={11} />
                                    Promoção
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-4 text-center font-medium text-slate-700">
                            {item.quantity}
                          </td>

                          {/* PREÇO UNITÁRIO */}

                          <td className="px-3 py-4 text-right">
                            {preco.temPromocao ? (
                              <div>
                                <p className="text-xs text-slate-400 line-through">
                                  {formatarMoeda(preco.precoOriginal)}
                                </p>

                                <p className="font-bold text-slate-800">
                                  {formatarMoeda(preco.precoFinal)}
                                </p>
                              </div>
                            ) : (
                              <p className="font-medium text-slate-800">
                                {formatarMoeda(preco.precoFinal)}
                              </p>
                            )}
                          </td>

                          {/* DESCONTO */}

                          <td className="px-3 py-4 text-right">
                            {preco.temPromocao ? (
                              <div>
                                <p className="font-bold text-red-600">
                                  -{formatarMoeda(preco.descontoUnitario)}
                                </p>

                                <p className="text-xs text-slate-500">
                                  {preco.percentagemDesconto}% / unidade
                                </p>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* TOTAL FINAL */}

                          <td className="px-3 py-4 text-right font-bold text-slate-900">
                            {formatarMoeda(preco.totalFinal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* RESUMO FINANCEIRO */}

            <section className="flex justify-end">
              <div
                className="w-full max-w-sm space-y-3 rounded-xl border p-5"
                style={{
                  borderColor: "#E5E5E5",
                  backgroundColor: "#F7F7F7",
                }}
              >
                {descontoTotal > 0 && (
                  <>
                    <div className="flex justify-between gap-4 text-sm text-slate-600">
                      <span>Subtotal original</span>

                      <span className="font-semibold text-slate-900">
                        {formatarMoeda(subtotalOriginal)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-4 text-sm text-red-600">
                      <span className="flex items-center gap-2">
                        <BadgePercent size={16} />
                        Desconto total
                      </span>

                      <span className="font-bold">
                        -{formatarMoeda(descontoTotal)}
                      </span>
                    </div>
                  </>
                )}

                <div
                  className="border-t pt-3"
                  style={{ borderColor: CORES.cinza }}
                >
                  <div className="flex items-center justify-between gap-4 text-lg font-black text-slate-900">
                    <span>TOTAL FINAL</span>

                    <span>{formatarMoeda(totalPromocional)}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* OBSERVAÇÕES */}

            {cotacao.notes && (
              <section
                className="border-t pt-5"
                style={{ borderColor: "#E5E5E5" }}
              >
                <h2
                  className="mb-2 font-bold"
                  style={{ color: CORES.bordo }}
                >
                  Observações
                </h2>

                <p className="whitespace-pre-wrap text-sm text-slate-600">
                  {cotacao.notes}
                </p>
              </section>
            )}

            {/* CARIMBO - INCLINADO 30 GRAUS */}

            <section className="w-full pt-6 text-center print:break-inside-avoid">
              <div className="mx-auto flex w-full justify-center">
                <Image
                  src="/carrimbo.jpeg"
                  alt="Carimbo MSW BUSINESS"
                  width={220}
                  height={140}
                  className="mx-auto block h-auto w-[180px] rotate-[-30deg] object-contain"
                  priority
                  unoptimized
                />
              </div>
            </section>

            {/* FORMAS DE PAGAMENTO */}

            <section className="border-t border-slate-200 pt-5 print:break-inside-avoid">
              <h2
                className="mb-5 text-center text-sm font-bold uppercase tracking-wide"
                style={{ color: CORES.bordo }}
              >
                Formas de pagamento
              </h2>

              <div className="grid grid-cols-3 items-center gap-3">

                {/* M-PESA */}

                <div className="flex flex-col items-center justify-center gap-2 text-center">
                  <div className="flex h-12 items-center justify-center">
                    <Image
                      src="/mpesa.jpg"
                      alt="M-Pesa"
                      width={110}
                      height={55}
                      unoptimized
                      className="h-11 w-auto max-w-[110px] object-contain"
                    />
                  </div>

                  <p className="text-xs font-bold text-slate-800">
                    M-Pesa
                  </p>

                  <p className="text-[10px] text-slate-600">
                    (+258) 84xxxxxxxx
                  </p>
                </div>

                {/* E-MOLA */}

                <div className="flex flex-col items-center justify-center gap-2 text-center">
                  <div className="flex h-12 items-center justify-center">
                    <Image
                      src="/emola.png"
                      alt="e-Mola"
                      width={110}
                      height={55}
                      unoptimized
                      className="h-11 w-auto max-w-[110px] object-contain"
                    />
                  </div>

                  <p className="text-xs font-bold text-slate-800">
                    e-Mola
                  </p>

                  <p className="text-[10px] text-slate-600">
                    (+258) 86xxxxxxxx
                  </p>
                </div>

                {/* DINHEIRO VIVO */}

                <div className="flex flex-col items-center justify-center gap-2 text-center">
                  <div className="flex h-12 items-center justify-center">
                    <Banknote
                      size={38}
                      strokeWidth={1.5}
                      style={{ color: CORES.bordo }}
                    />
                  </div>

                  <p className="text-xs font-bold text-slate-800">
                    Dinheiro vivo
                  </p>

                  <p className="text-[10px] text-slate-600">
                    Pagamento em numerário
                  </p>
                </div>

              </div>
            </section>

            {/* RODAPÉ */}

            <footer
              className="border-t pt-5 text-center text-xs text-slate-500 print:break-inside-avoid"
              style={{ borderColor: "#E5E5E5" }}
            >
              <p
                className="font-semibold"
                style={{ color: CORES.bordo }}
              >
                MSW BUSINESS — Obrigado pela preferência.
              </p>

              <p className="mt-2">
                <MapPin size={13} className="mr-1 inline-block" />
                Alto-Maé, cruzamento entre a Av. Mário Nguabi e a Rua da Guiné, Maputo.
              </p>

              <p className="mt-1">
                Esta cotação é válida por 5 dias após a emissão.
              </p>
            </footer>

          </div>
        </article>
      </div>

      {/* CONFIGURAÇÃO DE IMPRESSÃO */}

      <style jsx global>{`
        @page {
          size: A4;
          margin: 12mm;
        }

        @media print {
          html,
          body {
            background: white !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }

          .print\\:hidden {
            display: none !important;
          }

          article {
            box-shadow: none !important;
            border-radius: 0 !important;
          }

          header {
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }

          table thead {
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }

          section,
          footer {
            break-inside: avoid;
          }
        }
      `}</style>
    </main>
  );
}

// =====================================================
// EXPORTAÇÃO
// =====================================================

export default function CotacaoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2
            className="h-8 w-8 animate-spin"
            style={{ color: CORES.bordo }}
          />
        </div>
      }
    >
      <CotacaoConteudo />
    </Suspense>
  );
}
