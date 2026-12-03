
export default function ContaLoading() {
  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <div className="mb-8 h-8 w-56 animate-pulse rounded-lg bg-gray-200" />

        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="hidden min-h-[600px] animate-pulse rounded-2xl bg-gray-200 lg:block" />

          <div className="space-y-6">
            <div className="h-40 animate-pulse rounded-2xl bg-gray-200" />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-32 animate-pulse rounded-2xl bg-gray-200"
                />
              ))}
            </div>

            <div className="h-72 animate-pulse rounded-2xl bg-gray-200" />
          </div>
        </div>
      </div>
    </main>
  );
}


