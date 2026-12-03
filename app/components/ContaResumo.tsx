
"use client";

import {
  ShoppingBag,
  Clock3,
  CheckCircle2,
  Heart,
  ArrowUpRight,
} from "lucide-react";

type ContaResumoProps = {
  resumo: {
    totalEncomendas: number;
    encomendasPendentes: number;
    encomendasConcluidas: number;
    encomendasCanceladas: number;
    totalFavoritos: number;
    totalArtigosCarrinho: number;
  };
};

export default function ContaResumo({ resumo }: ContaResumoProps) {
  const indicadores = [
    {
      titulo: "Total de encomendas",
      valor: resumo.totalEncomendas,
      descricao: "Encomendas registadas",
      icon: ShoppingBag,
      cor: "bg-blue-50 text-blue-700",
    },
    {
      titulo: "Em andamento",
      valor: resumo.encomendasPendentes,
      descricao: "Aguardam conclusão",
      icon: Clock3,
      cor: "bg-amber-50 text-amber-700",
    },
    {
      titulo: "Concluídas",
      valor: resumo.encomendasConcluidas,
      descricao: "Encomendas entregues",
      icon: CheckCircle2,
      cor: "bg-emerald-50 text-emerald-700",
    },
    {
      titulo: "Favoritos",
      valor: resumo.totalFavoritos,
      descricao: "Produtos guardados",
      icon: Heart,
      cor: "bg-rose-50 text-rose-700",
    },
  ];

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#071B2D]">
            Resumo da conta
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Acompanha a actividade da tua conta.
          </p>
        </div>

        <span className="hidden text-xs font-medium text-gray-400 sm:block">
          Indicadores gerais
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {indicadores.map((item) => {
          const Icon = item.icon;

          return (
            <article
              key={item.titulo}
              className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.cor}`}>
                  <Icon size={21} />
                </div>

                <ArrowUpRight size={17} className="text-gray-300" />
              </div>

              <p className="mt-5 text-3xl font-black tabular-nums text-[#071B2D]">
                {item.valor}
              </p>

              <h3 className="mt-1 text-sm font-bold text-gray-700">
                {item.titulo}
              </h3>

              <p className="mt-1 text-xs text-gray-400">
                {item.descricao}
              </p>
            </article>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Artigos no carrinho
              </p>
              <p className="mt-2 text-2xl font-black text-[#071B2D]">
                {resumo.totalArtigosCarrinho}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
              <ShoppingBag size={21} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Encomendas canceladas
              </p>
              <p className="mt-2 text-2xl font-black text-[#071B2D]">
                {resumo.encomendasCanceladas}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-gray-600">
              <Clock3 size={21} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
