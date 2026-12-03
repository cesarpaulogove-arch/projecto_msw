
export default function LoadingEncomendas() {
  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
        {/* Título */}
        <div className="mb-8 h-8 w-56 animate-pulse rounded-lg bg-gray-200" />

        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          {/* Sidebar */}
          <div className="hidden min-h-[600px] animate-pulse rounded-2xl bg-gray-200 lg:block" />

          {/* Conteúdo */}
          <div className="min-w-0 space-y-6">
            {/* Cabeçalho */}
            <div className="h-40 animate-pulse rounded-2xl bg-gray-200" />

            {/* Indicadores */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-28 animate-pulse rounded-2xl bg-gray-200"
                />
              ))}
            </div>

            {/* Histórico de encomendas */}
            <div className="space-y-4 rounded-2xl bg-white p-5">
              <div className="h-6 w-52 animate-pulse rounded-lg bg-gray-200" />

              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-24 animate-pulse rounded-xl bg-gray-100"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
