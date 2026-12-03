
import jsPDF from "jspdf";

export interface ItemPDFEncomenda {
  nome: string;
  quantidade: number;
  preco: number;
  precoOriginal?: number | null;
  total: number;
  image?: string | null;
  images?: string[];
}

export interface DadosPDFEncomenda {
  id: string;
  orderNumber: string;
  estado: string;
  customerType: "INDIVIDUAL" | "COMPANY";
  cliente: string;
  empresa?: string | null;
  nuit?: string | null;
  telefone: string;
  email?: string | null;
  endereco: string;
  distrito?: string | null;
  observacoes?: string | null;
  produtos: ItemPDFEncomenda[];
  entrega: number;
  total: number;
  data: string | Date;
}

const formatarPreco = (valor: number) =>
  `${valor.toLocaleString("pt-MZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} MT`;

const formatarData = (data: string | Date) =>
  new Date(data).toLocaleDateString("pt-MZ", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Maputo",
  });

// =====================================================
// CARREGAR E CONVERTER IMAGENS
// =====================================================

async function carregarImagem(
  caminho: string | null | undefined
): Promise<string | null> {
  if (!caminho?.trim()) return null;

  let urlTemporaria: string | null = null;

  try {
    const resposta = await fetch(caminho, {
      mode: "cors",
      cache: "no-cache",
    });

    if (!resposta.ok) {
      throw new Error(
        `Erro HTTP ${resposta.status}: ${resposta.statusText}`
      );
    }

    const blob = await resposta.blob();

    if (!blob.type.startsWith("image/")) {
      throw new Error(
        `Formato inválido: ${blob.type}`
      );
    }

    urlTemporaria = URL.createObjectURL(blob);

    const imagem = await new Promise<HTMLImageElement>(
      (resolve, reject) => {
        const img = new Image();

        img.onload = () => resolve(img);

        img.onerror = () =>
          reject(
            new Error("Não foi possível descodificar a imagem")
          );

        img.src = urlTemporaria!;
      }
    );

    const canvas = document.createElement("canvas");

    canvas.width = imagem.naturalWidth;
    canvas.height = imagem.naturalHeight;

    const contexto = canvas.getContext("2d");

    if (!contexto) {
      throw new Error(
        "Não foi possível criar o contexto Canvas"
      );
    }

    contexto.fillStyle = "#FFFFFF";
    contexto.fillRect(0, 0, canvas.width, canvas.height);

    contexto.drawImage(
      imagem,
      0,
      0,
      canvas.width,
      canvas.height
    );

    return canvas.toDataURL("image/jpeg", 0.9);
  } catch (error) {
    console.error(
      "Erro ao carregar imagem:",
      caminho,
      error
    );

    return null;
  } finally {
    if (urlTemporaria) {
      URL.revokeObjectURL(urlTemporaria);
    }
  }
}

// =====================================================
// CARREGAR LOGÓTIPO ORIGINAL
// =====================================================

async function carregarLogo(): Promise<string> {
  const resposta = await fetch("/msw_logo.png");

  if (!resposta.ok) {
    throw new Error(
      "Não foi possível carregar o logótipo MSW BUSINESS."
    );
  }

  const blob = await resposta.blob();

  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      if (typeof leitor.result === "string") {
        resolve(leitor.result);
      } else {
        reject(
          new Error("Formato do logótipo inválido.")
        );
      }
    };

    leitor.onerror = () =>
      reject(
        new Error("Erro ao ler o logótipo.")
      );

    leitor.readAsDataURL(blob);
  });
}

// =====================================================
// GERAR PDF DA ENCOMENDA
// =====================================================

export async function gerarPDFEncomenda(
  dados: DadosPDFEncomenda
): Promise<void> {
  const pdf = new jsPDF("p", "mm", "a4");

  const larguraPagina = pdf.internal.pageSize.getWidth();
  const alturaPagina = pdf.internal.pageSize.getHeight();

  const margem = 15;
  const larguraConteudo = larguraPagina - margem * 2;

  // IDENTIDADE VISUAL MSW BUSINESS

  const bordo: [number, number, number] = [92, 12, 35];
  const cinzentoMedio: [number, number, number] = [125, 125, 125];
  const branco: [number, number, number] = [255, 255, 255];

  const verde: [number, number, number] = [22, 130, 75];

  const azulEscuro = bordo;
  const azul = bordo;
  const cinzento = cinzentoMedio;

  const alturaRodape = 23;
  const limiteConteudo = alturaPagina - 65;

  const larguraColuna = (larguraConteudo - 12) / 2;
  const colunaEsquerda = margem;
  const colunaDireita = margem + larguraColuna + 12;

  let y = 49;

  // Carregar logótipo antes de desenhar as páginas

  let logoBase64: string | null = null;

  try {
    logoBase64 = await carregarLogo();
  } catch (error) {
    console.error("Erro ao carregar logótipo:", error);
  }

  const imagemCarimboPromise = carregarImagem("/carrimbo.jpeg");

  const temEntrega =
    typeof dados.distrito === "string" &&
    dados.distrito.trim() !== "" &&
    !["A COMBINAR", "N/A"].includes(
      dados.distrito.trim().toUpperCase()
    );

  // =====================================================
  // CÁLCULO DOS DESCONTOS
  // =====================================================

  const calculosProdutos = dados.produtos.map((produto) => {
    const precoOriginal =
      typeof produto.precoOriginal === "number" &&
      Number.isFinite(produto.precoOriginal) &&
      produto.precoOriginal > produto.preco
        ? produto.precoOriginal
        : produto.preco;

    const totalOriginal =
      precoOriginal * produto.quantidade;

    const totalAtual =
      Number.isFinite(produto.total)
        ? Math.max(0, produto.total)
        : produto.preco * produto.quantidade;

    const desconto = Math.max(
      0,
      totalOriginal - totalAtual
    );

    const temDesconto = desconto > 0;

    const percentagem =
      totalOriginal > 0
        ? Math.round((desconto / totalOriginal) * 100)
        : 0;

    return {
      ...produto,
      precoOriginal,
      totalOriginal,
      totalAtual,
      desconto,
      temDesconto,
      percentagem,
    };
  });

  console.log(
    "PRODUTOS RECEBIDOS PELO PDF:",
    dados.produtos.map((produto) => ({
      nome: produto.nome,
      image: produto.image,
      images: produto.images,
    }))
  );

  // =====================================================
  // CARREGAR IMAGENS DOS PRODUTOS
  // =====================================================

  const produtosComImagem = await Promise.all(
    calculosProdutos.map(async (produto) => {
      const imagensDisponiveis = [
        produto.image,
        ...(Array.isArray(produto.images)
          ? produto.images
          : []),
      ].filter(
        (imagem): imagem is string =>
          typeof imagem === "string" &&
          imagem.trim() !== ""
      );

      let imagemBase64: string | null = null;
      let imagemUtilizada: string | null = null;

      for (const url of imagensDisponiveis) {
        imagemBase64 = await carregarImagem(url);

        if (imagemBase64) {
          imagemUtilizada = url;
          break;
        }
      }

      if (!imagemBase64) {
        console.warn(
          "Não foi possível carregar nenhuma imagem do produto:",
          produto.nome,
          imagensDisponiveis
        );
      } else {
        console.log(
          "Imagem carregada para o PDF:",
          produto.nome,
          imagemUtilizada
        );
      }

      return {
        ...produto,
        imagemBase64,
      };
    })
  );

  // =====================================================
  // RESUMO DOS VALORES
  // =====================================================

  const subtotalOriginal = calculosProdutos.reduce(
    (total, produto) => total + produto.totalOriginal,
    0
  );

  const subtotalAtual = calculosProdutos.reduce(
    (total, produto) => total + produto.totalAtual,
    0
  );

  const descontoTotal = calculosProdutos.reduce(
    (total, produto) => total + produto.desconto,
    0
  );

  const temDesconto = descontoTotal > 0;

  const percentagemPoupada =
    subtotalOriginal > 0
      ? Math.round(
          (descontoTotal / subtotalOriginal) * 100
        )
      : 0;

  // =====================================================
  // CUSTO DE ENTREGA E TOTAL A PAGAR
  // =====================================================

  const custoEntrega = temEntrega
    ? Math.max(0, Number(dados.entrega) || 0)
    : 0;

  const totalPagar = subtotalAtual + custoEntrega;

  // =====================================================
  // CABEÇALHO MSW BUSINESS
  // =====================================================

  const adicionarCabecalho = () => {
    // Fundo bordô

    pdf.setFillColor(...bordo);
    pdf.rect(
      0,
      0,
      larguraPagina,
      38,
      "F"
    );

    // Faixa inferior cinzenta

    pdf.setFillColor(...cinzentoMedio);
    pdf.rect(
      0,
      36,
      larguraPagina,
      2,
      "F"
    );

    // Logótipo original, sem alterar as cores

    // LOGÓTIPO MSW BUSINESS — FORMATO HORIZONTAL

if (logoBase64) {
  try {
    const propriedades = pdf.getImageProperties(logoBase64);

    const larguraMaxima = 55;
    const alturaMaxima = 25;

    // Mantém a proporção original do logótipo
    const escala = Math.min(
      larguraMaxima / propriedades.width,
      alturaMaxima / propriedades.height
    );

    const larguraLogo = propriedades.width * escala;
    const alturaLogo = propriedades.height * escala;

    // Alinhamento vertical no banner
    const posicaoX = margem;
    const posicaoY = (36 - alturaLogo) / 2;

    pdf.addImage(
      logoBase64,
      "PNG",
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

    // Referência

    pdf.setTextColor(...branco);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);

    pdf.text(
      `Referência: ${dados.orderNumber}`,
      larguraPagina - margem,
      15,
      { align: "right" }
    );

    // Data

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);

    pdf.text(
      `Data: ${formatarData(dados.data)}`,
      larguraPagina - margem,
      23,
      { align: "right" }
    );

    pdf.setTextColor(0, 0, 0);

    y = 49;
  };

  const adicionarNovaPagina = () => {
    pdf.addPage();
    adicionarCabecalho();
  };

  // =====================================================
  // CONTROLO DO ESPAÇO
  // =====================================================

  const verificarEspaco = (altura: number): boolean => {
    if (y + altura > limiteConteudo) {
      adicionarNovaPagina();
      return true;
    }

    return false;
  };

  // =====================================================
  // TEXTO AUTOMÁTICO
  // =====================================================

  const adicionarTexto = (
    texto: string,
    x: number,
    largura: number,
    tamanho = 9,
    cor: [number, number, number] = [0, 0, 0]
  ) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(tamanho);
    pdf.setTextColor(...cor);

    const linhas = pdf.splitTextToSize(texto, largura);
    const altura = linhas.length * 4 + 1.5;

    verificarEspaco(altura);

    pdf.text(linhas, x, y);

    y += altura;
  };

  const adicionarLinha = () => {
    verificarEspaco(7);

    pdf.setDrawColor(210, 210, 210);

    pdf.line(
      margem,
      y,
      larguraPagina - margem,
      y
    );

    y += 6;
  };

  adicionarCabecalho();

  // =====================================================
  // INFORMAÇÕES DO CLIENTE E DA LOJA
  // =====================================================

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.setTextColor(...azul);

  pdf.text("INFORMAÇÕES", margem, y);

  y += 8;

  const inicioColunas = y;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...azul);

  pdf.text("DADOS DO CLIENTE", colunaEsquerda, y);

  let yCliente = y + 6;

  const dadosCliente = [
    `Cliente: ${dados.cliente}`,
    ...(dados.customerType === "COMPANY"
      ? [
          `Empresa: ${dados.empresa || "-"}`,
          `NUIT: ${dados.nuit || "-"}`,
        ]
      : []),
    `Telefone: ${dados.telefone}`,
    `Email: ${dados.email || "-"}`,
    ...(temEntrega
      ? [
          `Endereço: ${dados.endereco || "-"}`,
          `Zona: ${dados.distrito}`,
        ]
      : ["Modalidade: Levantamento na loja"]),
  ];

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(0, 0, 0);

  for (const texto of dadosCliente) {
    const linhas = pdf.splitTextToSize(
      texto,
      larguraColuna
    );

    pdf.text(linhas, colunaEsquerda, yCliente);

    yCliente += linhas.length * 4 + 1.5;
  }

  // DADOS DA LOJA

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...azul);

  pdf.text("MSW BUSINESS", colunaDireita, y);

  let yLoja = y + 6;

  const dadosLoja = [
    "Loja de componentes electrónicos",
    "WhatsApp: 864 018 233",
    "Localização: Alto-Maé, Maputo",
    "Av. Mário Nguabi, cruzamento com a Rua da Guiné.",
  ];

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(0, 0, 0);

  for (const texto of dadosLoja) {
    const linhas = pdf.splitTextToSize(
      texto,
      larguraColuna
    );

    pdf.text(linhas, colunaDireita, yLoja);

    yLoja += linhas.length * 4 + 1.5;
  }

  const fimColunas = Math.max(yCliente, yLoja);

  pdf.setDrawColor(210, 210, 210);

  pdf.line(
    margem + larguraColuna + 6,
    inicioColunas - 2,
    margem + larguraColuna + 6,
    fimColunas + 1
  );

  y = fimColunas + 5;

  adicionarLinha();

  // =====================================================
  // PRODUTOS DA COMPRA
  // =====================================================

  const tituloProdutos = () => {
    verificarEspaco(17);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(...azul);

    pdf.text("PRODUTOS DA COMPRA", margem, y);

    y += 8;
  };

  // COLUNAS DA TABELA

  const colunaImagem = margem + 2;
  const colunaProduto = margem + 19;
  const colunaQuantidade = 105;
  const colunaOriginal = 125;
  const colunaPreco = 158;
  const colunaTotal = larguraPagina - margem - 2;

const cabecalhoTabela = () => {
  verificarEspaco(14);

  pdf.setFillColor(...bordo);

  pdf.rect(
    margem,
    y - 4.5,
    larguraConteudo,
    9,
    "F"
  );

  pdf.setTextColor(...branco);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);

  pdf.text("Imagem", colunaImagem, y);
  pdf.text("Produto", colunaProduto, y);
  pdf.text("Qtd.", colunaQuantidade, y);
  pdf.text("Normal", colunaOriginal, y);
  pdf.text("Actual", colunaPreco, y);

  pdf.text(
    "Total",
    colunaTotal,
    y,
    { align: "right" }
  );

  y += 8;

  pdf.setTextColor(0, 0, 0);
};

  tituloProdutos();
  cabecalhoTabela();

  for (const produto of produtosComImagem) {
    const larguraNome =
      colunaQuantidade - colunaProduto - 5;

    const nomeLinhas = pdf.splitTextToSize(
      produto.nome,
      larguraNome
    );

    const alturaTexto =
      nomeLinhas.length * 4 + 2;

    const alturaLinha = Math.max(
      17,
      alturaTexto + (produto.temDesconto ? 5 : 0)
    );

    if (y + alturaLinha + 3 > limiteConteudo) {
      adicionarNovaPagina();

      tituloProdutos();
      cabecalhoTabela();
    }

    const inicioLinha = y;

    // IMAGEM DO PRODUTO

    if (produto.imagemBase64) {
      try {
        pdf.addImage(
          produto.imagemBase64,
          "JPEG",
          colunaImagem,
          inicioLinha - 3,
          13,
          13,
          undefined,
          "FAST"
        );
      } catch (error) {
        console.error(
          "Erro ao inserir imagem no PDF:",
          produto.nome,
          error
        );

        pdf.setDrawColor(210, 210, 210);

        pdf.rect(
          colunaImagem,
          inicioLinha - 3,
          13,
          13
        );
      }
    } else {
      pdf.setDrawColor(210, 210, 210);

      pdf.rect(
        colunaImagem,
        inicioLinha - 3,
        13,
        13
      );

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(5);
      pdf.setTextColor(130, 130, 130);

      pdf.text(
        "Sem foto",
        colunaImagem + 6.5,
        inicioLinha + 4,
        { align: "center" }
      );
    }

    // NOME DO PRODUTO

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(0, 0, 0);

    pdf.text(
      nomeLinhas,
      colunaProduto,
      inicioLinha
    );

    // QUANTIDADE

    pdf.text(
      String(produto.quantidade),
      colunaQuantidade,
      inicioLinha
    );

    // PREÇO ORIGINAL

    if (produto.temDesconto) {
      pdf.setTextColor(120, 120, 120);
    } else {
      pdf.setTextColor(0, 0, 0);
    }

    pdf.text(
      formatarPreco(produto.precoOriginal),
      colunaOriginal,
      inicioLinha,
      { align: "right" }
    );

    // PREÇO ACTUAL

    pdf.setFont("helvetica", "bold");

    if (produto.temDesconto) {
      pdf.setTextColor(...verde);
    } else {
      pdf.setTextColor(0, 0, 0);
    }

    pdf.text(
      formatarPreco(produto.preco),
      colunaPreco,
      inicioLinha,
      { align: "right" }
    );

    // TOTAL EFECTIVO

    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(0, 0, 0);

    pdf.text(
      formatarPreco(produto.totalAtual),
      colunaTotal,
      inicioLinha,
      { align: "right" }
    );

    // DESCONTO POR PRODUTO

    if (produto.temDesconto) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(6);
      pdf.setTextColor(...verde);

      pdf.text(
        `Desconto: ${formatarPreco(produto.desconto)} (${produto.percentagem}%)`,
        colunaProduto,
        inicioLinha + nomeLinhas.length * 4 + 2
      );
    }

    // FINAL DA LINHA

    y = inicioLinha + alturaLinha;

    pdf.setDrawColor(225, 225, 225);

    pdf.line(
      margem,
      y,
      larguraPagina - margem,
      y
    );

    y += 3;
  }


  // =====================================================
  // RESUMO FINANCEIRO DA COMPRA
  // =====================================================

  const alturaResumo =
    31 +
    (temDesconto ? 7 : 0) +
    (temEntrega ? 7 : 0);

  y += 3;

  verificarEspaco(alturaResumo + 5);

  pdf.setFillColor(240, 244, 248);

  pdf.roundedRect(
    margem,
    y - 5,
    larguraConteudo,
    alturaResumo,
    2,
    2,
    "F"
  );

  // =====================================================
  // VALORES DOS PRODUTOS E DESCONTO
  // SÓ APARECEM QUANDO EXISTE DESCONTO
  // =====================================================

  if (temDesconto) {
    // VALOR ORIGINAL

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...cinzento);

    pdf.text(
      "Valor dos produtos sem desconto:",
      margem + 4,
      y
    );

    pdf.text(
      formatarPreco(subtotalOriginal),
      larguraPagina - margem - 4,
      y,
      { align: "right" }
    );

    y += 7;

    // DESCONTO APLICADO - VERMELHO

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(220, 38, 38);

    pdf.text(
      "Desconto aplicado:",
      margem + 4,
      y
    );

    pdf.text(
      `- ${formatarPreco(descontoTotal)}`,
      larguraPagina - margem - 4,
      y,
      { align: "right" }
    );

    y += 7;

    // VALOR DOS PRODUTOS COM DESCONTO

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(0, 0, 0);

    pdf.text(
      "Valor dos produtos com desconto:",
      margem + 4,
      y
    );

    pdf.text(
      formatarPreco(subtotalAtual),
      larguraPagina - margem - 4,
      y,
      { align: "right" }
    );

    y += 7;
  }

  // =====================================================
  // ENTREGA
  // =====================================================

  if (temEntrega) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...cinzento);

    pdf.text(
      "Custo de entrega:",
      margem + 4,
      y
    );

    pdf.text(
      formatarPreco(custoEntrega),
      larguraPagina - margem - 4,
      y,
      { align: "right" }
    );

    y += 7;
  }

  // =====================================================
  // TOTAL FINAL
  // =====================================================

  y += 2;

  pdf.setFillColor(...bordo);

  pdf.roundedRect(
    margem + 2,
    y - 4,
    larguraConteudo - 4,
    14,
    2,
    2,
    "F"
  );

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...branco);

  pdf.text(
    "TOTAL A PAGAR",
    margem + 6,
    y + 5
  );

  pdf.text(
    formatarPreco(totalPagar),
    larguraPagina - margem - 6,
    y + 5,
    { align: "right" }
  );

  y += 18;

  // =====================================================
  // INFORMAÇÃO DE ENTREGA OU LEVANTAMENTO
  // =====================================================

  verificarEspaco(23);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...azulEscuro);

  pdf.text(
    temEntrega
      ? "INFORMAÇÃO DE ENTREGA"
      : "LEVANTAMENTO NO ESTABELECIMENTO",
    margem,
    y
  );

  y += 6;

  const textoEntrega = temEntrega
    ? `A compra será entregue na zona ${dados.distrito}. Custo de entrega: ${formatarPreco(custoEntrega)}.`
    : "Caso não pretenda o serviço de entrega, poderá deslocar-se ao nosso estabelecimento para levantar a sua compra. Para mais informações, contacte-nos através do WhatsApp 864 018 233.";

  adicionarTexto(
    textoEntrega,
    margem,
    larguraConteudo,
    8
  );

  // =====================================================
  // OBSERVAÇÕES
  // =====================================================

  if (dados.observacoes?.trim()) {
    verificarEspaco(12);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(...azulEscuro);

    pdf.text("OBSERVAÇÕES", margem, y);

    y += 6;

    adicionarTexto(
      dados.observacoes.trim(),
      margem,
      larguraConteudo,
      8
    );
  }

  // =====================================================
  // MENSAGEM FINAL
  // =====================================================

  const mensagemFinal =
    "Agradecemos a preferência. A nossa equipa entrará em contacto para confirmar os detalhes da compra.";

  adicionarTexto(
    mensagemFinal,
    margem,
    larguraConteudo,
    8,
    cinzento
  );

  // =====================================================
  // CARIMBO NA ÚLTIMA PÁGINA
  // =====================================================

  const imagemCarimbo = await imagemCarimboPromise;

  if (imagemCarimbo) {
    const larguraCarimbo = 45;
    const alturaCarimbo = 28;

    const posicaoCarimboY = alturaPagina - 61;

    pdf.addImage(
      imagemCarimbo,
      "JPEG",
      (larguraPagina - larguraCarimbo) / 2,
      posicaoCarimboY,
      larguraCarimbo,
      alturaCarimbo
    );
  }

  // =====================================================
  // RODAPÉ EM TODAS AS PÁGINAS
  // =====================================================

  const totalPaginas = pdf.getNumberOfPages();

  for (
    let pagina = 1;
    pagina <= totalPaginas;
    pagina++
  ) {
    pdf.setPage(pagina);

    pdf.setDrawColor(210, 210, 210);

    pdf.line(
      margem,
      alturaPagina - alturaRodape,
      larguraPagina - margem,
      alturaPagina - alturaRodape
    );

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(...bordo);

    pdf.text(
      "MSW BUSINESS | CONTACTOS",
      larguraPagina / 2,
      alturaPagina - 18,
      { align: "center" }
    );

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(...cinzentoMedio);

    pdf.text(
      "WhatsApp: 864 018 233",
      larguraPagina / 2,
      alturaPagina - 13,
      { align: "center" }
    );

    pdf.text(
      "Alto-Maé, cruzamento entre a Av. Mário Nguabi e a Rua da Guiné, Maputo.",
      larguraPagina / 2,
      alturaPagina - 8,
      { align: "center" }
    );
  }

  // =====================================================
  // GUARDAR PDF
  // =====================================================

  pdf.save(
    `Compra-${dados.orderNumber}.pdf`
  );
}
