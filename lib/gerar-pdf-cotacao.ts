
import jsPDF from "jspdf";

export interface ItemPDFCotacao {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: string | number;
  originalUnitPrice?: string | number | null;
  total: string | number;
}

export interface DadosPDFCotacao {
  id: string;
  quoteNumber: string;

  customerType?: "INDIVIDUAL" | "COMPANY" | null;
  customerName: string;
  company?: string | null;
  nuit?: string | null;

  phone: string;
  email?: string | null;
  address?: string | null;

  subtotalOriginal?: string | number | null;
  discountTotal?: string | number | null;
  total: string | number;
  currency?: string;

  notes?: string | null;
  validUntil?: string | null;
  createdAt: string;

  items: ItemPDFCotacao[];
}

// =====================================================
// IDENTIDADE VISUAL MSW BUSINESS
// =====================================================

const COR = {
  bordo: [92, 12, 35] as [number, number, number],
  cinzaMedio: [125, 125, 125] as [number, number, number],
  branco: [255, 255, 255] as [number, number, number],

  azul: [92, 12, 35] as [number, number, number],
  ciano: [125, 125, 125] as [number, number, number],
  cinza: [100, 100, 100] as [number, number, number],
  claro: [245, 245, 245] as [number, number, number],
  escuro: [45, 45, 45] as [number, number, number],
  desconto: [16, 130, 75] as [number, number, number],
};

const MARGEM = 15;
const ALTURA_CABECALHO = 43;
const LIMITE_RODAPE = 27;

// =====================================================
// FUNÇÕES AUXILIARES
// =====================================================

function numeroSeguro(
  valor: string | number | null | undefined
): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

function moeda(
  valor: string | number,
  currency = "MZN"
): string {
  try {
    return new Intl.NumberFormat("pt-MZ", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numeroSeguro(valor));
  } catch {
    return `${numeroSeguro(valor).toFixed(2)} ${currency}`;
  }
}

function dataFormatada(data?: string | null): string {
  if (!data) return "—";

  const convertida = new Date(data);

  if (Number.isNaN(convertida.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-MZ", {
    timeZone: "Africa/Maputo",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(convertida);
}

function textoSeguro(valor?: string | null): string {
  return valor?.trim() || "Não indicado";
}

// =====================================================
// CONVERTER BLOB PARA BASE64
// =====================================================

function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      if (typeof leitor.result === "string") {
        resolve(leitor.result);
      } else {
        reject(new Error("Não foi possível converter a imagem."));
      }
    };

    leitor.onerror = () => {
      reject(new Error("Erro ao ler a imagem."));
    };

    leitor.readAsDataURL(blob);
  });
}

// =====================================================
// CARREGAR LOGÓTIPO ORIGINAL
// =====================================================

async function carregarLogo(): Promise<string | null> {
  try {
    const resposta = await fetch("/msw_logo.png", {
      cache: "no-cache",
    });

    if (!resposta.ok) {
      throw new Error(
        `Não foi possível carregar o logótipo: ${resposta.status}`
      );
    }

    const blob = await resposta.blob();

    if (!blob.type.startsWith("image/")) {
      throw new Error("O ficheiro do logótipo não é uma imagem válida.");
    }

    return await blobParaBase64(blob);
  } catch (error) {
    console.error("Erro ao carregar logótipo:", error);
    return null;
  }
}

// =====================================================
// CARREGAR CARIMBO ORIGINAL
// =====================================================

async function carregarCarimbo(): Promise<string | null> {
  try {
    const resposta = await fetch("/carrimbo.jpeg", {
      cache: "no-store",
    });

    if (!resposta.ok) {
      throw new Error(
        `Erro ao carregar carimbo: ${resposta.status}`
      );
    }

    const blob = await resposta.blob();

    if (!blob.type.includes("jpeg") && !blob.type.includes("jpg")) {
      throw new Error(
        `Formato inesperado do carimbo: ${blob.type}`
      );
    }

    return await blobParaBase64(blob);
  } catch (error) {
    console.error("Erro ao carregar carimbo:", error);
    return null;
  }
}

// =====================================================
// GERAR PDF DA COTAÇÃO
// =====================================================

export async function gerarPDFCotacao(
  dados: DadosPDFCotacao
): Promise<void> {
  if (
    !dados ||
    !dados.quoteNumber ||
    !dados.items?.length
  ) {
    throw new Error(
      "Os dados da cotação estão incompletos."
    );
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const larguraPagina = pdf.internal.pageSize.getWidth();
  const alturaPagina = pdf.internal.pageSize.getHeight();
  const larguraUtil = larguraPagina - MARGEM * 2;
  const moedaCotacao = dados.currency || "MZN";

  let y = 15;

  // =====================================================
  // 1. CARREGAR RECURSOS
  // =====================================================

  const [logoBase64, imagemCarimbo] = await Promise.all([
    carregarLogo(),
    carregarCarimbo(),
  ]);

  // =====================================================
  // 2. CALCULAR PREÇOS E DESCONTOS POR PRODUTO
  // =====================================================

  const produtosCalculados = dados.items.map((item) => {
    const quantidade = Math.max(
      0,
      numeroSeguro(item.quantity)
    );

    const precoFinal = Math.max(
      0,
      numeroSeguro(item.unitPrice)
    );

    const precoOriginalInformado =
      item.originalUnitPrice !== null &&
      item.originalUnitPrice !== undefined
        ? numeroSeguro(item.originalUnitPrice)
        : precoFinal;

    const precoOriginal = Math.max(
      precoFinal,
      precoOriginalInformado
    );

    const totalOriginal = precoOriginal * quantidade;

    const totalInformado = Number(item.total);

    const totalFinal = Number.isFinite(totalInformado)
      ? Math.max(0, totalInformado)
      : precoFinal * quantidade;

    const desconto = Math.max(
      0,
      totalOriginal - totalFinal
    );

    const precoUnitarioEfetivo =
      quantidade > 0
        ? totalFinal / quantidade
        : precoFinal;

    return {
      ...item,
      quantidade,
      precoOriginal,
      precoFinal: precoUnitarioEfetivo,
      totalOriginal,
      totalFinal,
      desconto,
      temDesconto: desconto > 0,
    };
  });

  const subtotalOriginalCalculado =
    produtosCalculados.reduce(
      (soma, item) => soma + item.totalOriginal,
      0
    );

  const subtotalFinalCalculado =
    produtosCalculados.reduce(
      (soma, item) => soma + item.totalFinal,
      0
    );

  const subtotalOriginalGuardado = numeroSeguro(
    dados.subtotalOriginal
  );

  const descontoGuardado = numeroSeguro(
    dados.discountTotal
  );

  const subtotalOriginal =
    subtotalOriginalGuardado > 0
      ? subtotalOriginalGuardado
      : subtotalOriginalCalculado;

  const descontoTotal =
    descontoGuardado > 0
      ? descontoGuardado
      : Math.max(
          0,
          subtotalOriginal - subtotalFinalCalculado
        );

  const totalPagar = Math.max(
    0,
    numeroSeguro(dados.total)
  );

  // =====================================================
  // 3. CABEÇALHO MSW BUSINESS
  // =====================================================

  function adicionarCabecalho() {
    // Fundo bordô
    pdf.setFillColor(...COR.bordo);

    pdf.rect(
      0,
      0,
      larguraPagina,
      ALTURA_CABECALHO,
      "F"
    );

    // Faixa inferior cinza médio
    pdf.setFillColor(...COR.cinzaMedio);

    pdf.rect(
      0,
      41,
      larguraPagina,
      2,
      "F"
    );

    // Logótipo original com proporção preservada
    if (logoBase64) {
      try {
        const propriedades = pdf.getImageProperties(
          logoBase64
        );

        const larguraMaxima = 65;
        const alturaMaxima = 32;

        const escala = Math.min(
          larguraMaxima / propriedades.width,
          alturaMaxima / propriedades.height
        );

        const larguraLogo = propriedades.width * escala;
        const alturaLogo = propriedades.height * escala;

        const posicaoX = MARGEM;

        const posicaoY =
          (41 - alturaLogo) / 2;

        pdf.addImage(
          logoBase64,
          propriedades.fileType,
          posicaoX,
          posicaoY,
          larguraLogo,
          alturaLogo
        );
      } catch (error) {
        console.error(
          "Erro ao inserir logótipo:",
          error
        );
      }
    }

    // Título da cotação
    pdf.setTextColor(...COR.branco);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(17);

    pdf.text(
      "COTACAO",
      larguraPagina - MARGEM,
      16,
      { align: "right" }
    );

    // Número da cotação
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);

    pdf.text(
      `Nº ${dados.quoteNumber}`,
      larguraPagina - MARGEM,
      24,
      { align: "right" }
    );

    // Data de emissão
    pdf.text(
      `Emitida: ${dataFormatada(dados.createdAt)}`,
      larguraPagina - MARGEM,
      31,
      { align: "right" }
    );

    pdf.setTextColor(0, 0, 0);
  }

  // =====================================================
  // 4. RODAPÉ
  // =====================================================

  function adicionarRodape() {
    const rodapeY = alturaPagina - 15;

    pdf.setDrawColor(...COR.cinzaMedio);

    pdf.line(
      MARGEM,
      rodapeY - 7,
      larguraPagina - MARGEM,
      rodapeY - 7
    );

    pdf.setTextColor(...COR.bordo);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);

    pdf.text(
      "MSW BUSINESS | CONTACTOS",
      larguraPagina / 2,
      rodapeY,
      { align: "center" }
    );

    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...COR.cinza);

    pdf.text(
      "WhatsApp: 864 018 233",
      larguraPagina / 2,
      rodapeY + 4,
      { align: "center" }
    );

    pdf.setFontSize(7);

    pdf.text(
      "Alto-Mae, cruzamento entre a Av. Mario Nguabi e a Rua da Guine, Maputo.",
      larguraPagina / 2,
      rodapeY + 8,
      { align: "center" }
    );
  }

  // =====================================================
  // 5. PAGINAÇÃO
  // =====================================================

  function novaPagina() {
    pdf.addPage();
    adicionarCabecalho();
    y = 53;
  }

  function verificarEspaco(altura: number) {
    const limite = alturaPagina - LIMITE_RODAPE;

    if (y + altura > limite) {
      novaPagina();
    }
  }

  adicionarCabecalho();
  y = 53;

  // =====================================================
  // 6. TÍTULOS
  // =====================================================

  function tituloSecao(titulo: string) {
    verificarEspaco(9);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(...COR.bordo);

    pdf.text(titulo, MARGEM, y);
    y += 7;
  }

  // =====================================================
  // 7. CLIENTE E LOJA
  // =====================================================

  tituloSecao(
    "INFORMACOES DO CLIENTE E ESTABELECIMENTO"
  );

  const larguraColuna = (larguraUtil - 10) / 2;

  const colunaEsquerda = MARGEM;
  const colunaDireita = MARGEM + larguraColuna + 10;

  const tipoCliente =
    dados.customerType === "COMPANY" || dados.company
      ? "Empresa"
      : "Pessoa individual";

  const dadosCliente = [
    `Tipo de cliente: ${tipoCliente}`,
    `Nome: ${textoSeguro(dados.customerName)}`,
    ...(tipoCliente === "Empresa"
      ? [
          `Empresa: ${textoSeguro(dados.company)}`,
          `NUIT: ${textoSeguro(dados.nuit)}`,
        ]
      : []),
    `Telefone: ${textoSeguro(dados.phone)}`,
    `Email: ${textoSeguro(dados.email)}`,
    `Endereco: ${textoSeguro(dados.address)}`,
  ];

  const dadosLoja = [
    "MSW BUSINESS",
    "Loja de componentes electronicos",
    "WhatsApp: 864 018 233",
    "Localizacao: Alto-Mae, Maputo",
    "Av. Mario Nguabi, cruzamento entre",
    "a Rua da Guine.",
  ];

  pdf.setFillColor(...COR.claro);

  pdf.roundedRect(
    MARGEM,
    y,
    larguraUtil,
    43,
    2,
    2,
    "F"
  );

  pdf.setDrawColor(...COR.cinzaMedio);

  pdf.line(
    larguraPagina / 2,
    y + 4,
    larguraPagina / 2,
    y + 39
  );

  function escreverColuna(
    linhas: string[],
    x: number,
    largura: number
  ) {
    let posicaoY = y + 7;

    linhas.forEach((linha) => {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(...COR.escuro);

      const partes = pdf.splitTextToSize(
        linha,
        largura
      );

      pdf.text(partes, x, posicaoY);

      posicaoY += partes.length * 4 + 1;
    });

    return posicaoY;
  }

  const fimCliente = escreverColuna(
    dadosCliente,
    colunaEsquerda + 4,
    larguraColuna - 8
  );

  escreverColuna(
    dadosLoja,
    colunaDireita,
    larguraColuna - 4
  );

  y += Math.max(
    43,
    fimCliente - y + 5
  ) + 7;

  // =====================================================
  // 8. INFORMAÇÃO DA COTAÇÃO
  // =====================================================

  tituloSecao("INFORMACAO DA COTACAO");

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...COR.escuro);

  pdf.text(
    `Numero: ${dados.quoteNumber}`,
    MARGEM,
    y
  );

  pdf.text(
    `Emissao: ${dataFormatada(dados.createdAt)}`,
    MARGEM + 85,
    y
  );

  y += 6;

  pdf.text(
    `Validade: ${dataFormatada(dados.validUntil)}`,
    MARGEM,
    y
  );

  y += 10;

  // =====================================================
  // 9. TABELA DE PRODUTOS
  // =====================================================

  tituloSecao("PRODUTOS E SERVICOS");

  const colunas = {
    produto: MARGEM + 2,
    quantidade: MARGEM + 91,
    original: MARGEM + 127,
    unitario: MARGEM + 158,
    total: larguraPagina - MARGEM - 2,
  };

  function cabecalhoTabela() {
    pdf.setFillColor(...COR.bordo);

    pdf.rect(
      MARGEM,
      y - 5,
      larguraUtil,
      10,
      "F"
    );

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.5);
    pdf.setTextColor(...COR.branco);

    pdf.text(
      "PRODUTO",
      colunas.produto,
      y + 1
    );

    pdf.text(
      "QTD.",
      colunas.quantidade,
      y + 1,
      { align: "center" }
    );

    pdf.text(
      "PRECO ORIGINAL",
      colunas.original,
      y + 1,
      { align: "right" }
    );

    pdf.text(
      "PRECO C/DESC.",
      colunas.unitario,
      y + 1,
      { align: "right" }
    );

    pdf.text(
      "TOTAL",
      colunas.total,
      y + 1,
      { align: "right" }
    );

    y += 10;
  }

  cabecalhoTabela();

  // =====================================================
  // 10. PRODUTOS E DESCONTOS INDIVIDUAIS
  // =====================================================

  produtosCalculados.forEach((item) => {
    const nomeProduto = pdf.splitTextToSize(
      item.productName || "Produto sem nome",
      75
    );

    const alturaLinha = Math.max(
      9,
      nomeProduto.length * 4 + 4
    );

    const alturaDesconto = item.temDesconto ? 5 : 0;

    const alturaNecessaria =
      alturaLinha + alturaDesconto + 7;

    const limite = alturaPagina - LIMITE_RODAPE;

    if (y + alturaNecessaria > limite) {
      novaPagina();
      tituloSecao("PRODUTOS E SERVICOS");
      cabecalhoTabela();
    }

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(...COR.escuro);

    pdf.text(
      nomeProduto,
      colunas.produto,
      y + 2
    );

    pdf.text(
      String(item.quantidade),
      colunas.quantidade,
      y + 2,
      { align: "center" }
    );

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.setTextColor(...COR.cinza);

    pdf.text(
      moeda(item.precoOriginal, moedaCotacao),
      colunas.original,
      y + 2,
      { align: "right" }
    );

    pdf.setFont(
      "helvetica",
      item.temDesconto ? "bold" : "normal"
    );

    pdf.setTextColor(
      ...(item.temDesconto
        ? COR.desconto
        : COR.escuro)
    );

    pdf.text(
      moeda(item.precoFinal, moedaCotacao),
      colunas.unitario,
      y + 2,
      { align: "right" }
    );

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(...COR.bordo);

    pdf.text(
      moeda(item.totalFinal, moedaCotacao),
      colunas.total,
      y + 2,
      { align: "right" }
    );

    y += alturaLinha;

    if (item.temDesconto) {
      pdf.setFont("helvetica", "italic");
      pdf.setFontSize(7);
      pdf.setTextColor(...COR.desconto);

      pdf.text(
        `Desconto aplicado: - ${moeda(item.desconto, moedaCotacao)}`,
        colunas.produto,
        y
      );

      y += 4;
    }

    pdf.setDrawColor(...COR.cinzaMedio);

    pdf.line(
      MARGEM,
      y,
      larguraPagina - MARGEM,
      y
    );

    y += 3;
  });

  // =====================================================
  // 11. RESUMO FINANCEIRO
  // =====================================================

  const alturaResumo =
    descontoTotal > 0 ? 34 : 24;

  verificarEspaco(alturaResumo + 12);

  y += 5;

  const larguraResumo = 85;

  const xResumo =
    larguraPagina - MARGEM - larguraResumo;

  pdf.setFillColor(...COR.claro);

  pdf.roundedRect(
    xResumo,
    y,
    larguraResumo,
    alturaResumo,
    2,
    2,
    "F"
  );

  let resumoY = y + 7;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(...COR.cinza);

  pdf.text(
    "Subtotal original",
    xResumo + 5,
    resumoY
  );

  pdf.text(
    moeda(subtotalOriginal, moedaCotacao),
    xResumo + larguraResumo - 5,
    resumoY,
    { align: "right" }
  );

  resumoY += 7;

  if (descontoTotal > 0) {
    pdf.setTextColor(...COR.desconto);
    pdf.setFont("helvetica", "bold");

    pdf.text(
      "Desconto total",
      xResumo + 5,
      resumoY
    );

    pdf.text(
      `- ${moeda(descontoTotal, moedaCotacao)}`,
      xResumo + larguraResumo - 5,
      resumoY,
      { align: "right" }
    );

    resumoY += 7;
  }

  pdf.setDrawColor(...COR.cinzaMedio);

  pdf.line(
    xResumo + 5,
    resumoY - 3,
    xResumo + larguraResumo - 5,
    resumoY - 3
  );

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.setTextColor(...COR.bordo);

  pdf.text(
    "TOTAL",
    xResumo + 5,
    resumoY + 4
  );

  pdf.text(
    moeda(totalPagar, moedaCotacao),
    xResumo + larguraResumo - 5,
    resumoY + 4,
    { align: "right" }
  );

  y += alturaResumo + 7;

  // =====================================================
  // 12. OBSERVAÇÕES
  // =====================================================

  if (dados.notes?.trim()) {
    const observacoes = pdf.splitTextToSize(
      dados.notes.trim(),
      larguraUtil - 4
    );

    verificarEspaco(
      observacoes.length * 4 + 14
    );

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setTextColor(...COR.bordo);

    pdf.text(
      "OBSERVACOES",
      MARGEM,
      y
    );

    y += 6;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...COR.cinza);

    pdf.text(
      observacoes,
      MARGEM,
      y
    );

    y += observacoes.length * 4 + 7;
  }

  // =====================================================
  // 13. VALIDADE
  // =====================================================

  const mensagem = dados.validUntil
    ? `Esta cotacao e valida ate ${dataFormatada(dados.validUntil)}.`
    : "Consulte a data de validade indicada nesta cotacao.";

  const mensagemLinhas = pdf.splitTextToSize(
    mensagem,
    larguraUtil
  );

  verificarEspaco(
    mensagemLinhas.length * 4 + 10
  );

  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(8);
  pdf.setTextColor(...COR.cinza);

  pdf.text(
    mensagemLinhas,
    larguraPagina / 2,
    y,
    { align: "center" }
  );

  y += mensagemLinhas.length * 4 + 10;

  // =====================================================
  // 14. CARIMBO
  // =====================================================

  const larguraCarimbo = 45;
  const alturaCarimbo = 29;

  if (imagemCarimbo) {
    if (y + alturaCarimbo > alturaPagina - LIMITE_RODAPE) {
      novaPagina();
    }

    const xCarimbo =
      (larguraPagina - larguraCarimbo) / 2;

    try {
      const propriedadesCarimbo =
        pdf.getImageProperties(imagemCarimbo);

      pdf.addImage(
        imagemCarimbo,
        propriedadesCarimbo.fileType,
        xCarimbo,
        y,
        larguraCarimbo,
        alturaCarimbo
      );
    } catch (error) {
      console.error(
        "Erro ao inserir carimbo:",
        error
      );
    }
  }

  // =====================================================
  // 15. RODAPÉ EM TODAS AS PÁGINAS
  // =====================================================

  const totalPaginas = pdf.getNumberOfPages();

  for (
    let pagina = 1;
    pagina <= totalPaginas;
    pagina++
  ) {
    pdf.setPage(pagina);
    adicionarRodape();
  }

  // =====================================================
  // 16. GUARDAR PDF
  // =====================================================

  pdf.save(
    `Cotacao-${dados.quoteNumber}.pdf`
  );
}
