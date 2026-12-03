
"use client";

import { useEffect, useState } from "react";
import {
  Search,
  ShoppingCart,
  UserRound,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

import { useCarrinho } from "@/app/components/carrinho/CartProvider";

export default function Header() {
  const [search, setSearch] = useState("");
  const [montado, setMontado] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);

  const { quantidadeTotal } = useCarrinho();

  useEffect(() => {
    setMontado(true);
  }, []);

  function handleSearch() {
    const termo = search.trim();

    if (!termo) return;

    window.location.href = `/?pesquisa=${encodeURIComponent(termo)}`;
  }

  const quantidadeVisivel = montado ? quantidadeTotal : 0;

  return (
    <header className="bg-white text-black shadow-sm">
      <div className="mx-auto max-w-7xl px-5 py-3">
        <div className="flex items-center justify-between gap-5">

          {/* LOGÓTIPO */}
          <Link
            href="/"
            className="relative flex shrink-0 items-center"
            aria-label="MSW BUSINESS - Página inicial"
          >
            <Image
              src="/msw_logo.png"
              alt="MSW BUSINESS"
              width={200}
              height={7}
              priority
              className="h-[100px] w-auto object-contain sm:h-[100px]"
            />
          </Link>

          {/* PESQUISA DESKTOP */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="hidden max-w-xl flex-1 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 transition focus-within:border-[#A71920] focus-within:ring-1 focus-within:ring-[#A71920] md:flex"
          >
            <input
              type="search"
              placeholder="Pesquisar por nome ou código (ex.: ESP32, LM7805)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent px-4 py-3 text-sm text-black outline-none placeholder:text-gray-500"
            />

            <button
              type="submit"
              className="bg-[#A71920] px-5 text-white transition hover:bg-[#811218]"
              aria-label="Pesquisar componentes"
            >
              <Search size={21} />
            </button>
          </form>

          {/* ACÇÕES */}
          <div className="flex items-center gap-5">

            {/* CARRINHO */}
            <Link
              href="/carrinho"
              className="relative flex items-center gap-2 text-black transition hover:text-[#A71920]"
              aria-label={`Carrinho de compras: ${quantidadeVisivel} produtos`}
            >
              <ShoppingCart size={25} />

              <span className="hidden text-sm font-medium lg:inline">
                Carrinho
              </span>

              {quantidadeVisivel > 0 && (
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A71920] px-1 text-[10px] font-bold text-white">
                  {quantidadeVisivel > 99 ? "99+" : quantidadeVisivel}
                </span>
              )}
            </Link>

            {/* CONTA */}
            <Link
              href="/minha-conta"
              className="hidden items-center gap-2 text-black transition hover:text-[#A71920] sm:flex"
            >
              <UserRound size={23} />

              <span className="text-sm font-medium">
                Minha conta
              </span>
            </Link>

            {/* MENU MOBILE */}
            <button
              type="button"
              onClick={() => setMenuAberto(!menuAberto)}
              className="text-black transition hover:text-[#A71920] md:hidden"
              aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menuAberto}
            >
              {menuAberto ? <X size={26} /> : <Menu size={26} />}
            </button>
          </div>
        </div>

        {/* PESQUISA MOBILE */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          className="mt-3 flex overflow-hidden rounded-lg border border-gray-200 bg-gray-50 transition focus-within:border-[#A71920] focus-within:ring-1 focus-within:ring-[#A71920] md:hidden"
        >
          <input
            type="search"
            placeholder="Pesquisar por nome ou código..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-black outline-none placeholder:text-gray-500"
          />

          <button
            type="submit"
            className="bg-[#A71920] px-4 text-white transition hover:bg-[#811218]"
            aria-label="Pesquisar componentes"
          >
            <Search size={19} />
          </button>
        </form>

        {/* MENU MOBILE */}
        {menuAberto && (
          <nav className="mt-3 space-y-1 border-t border-gray-200 pt-3 md:hidden">
            <Link
              href="/"
              onClick={() => setMenuAberto(false)}
              className="block rounded-lg px-3 py-3 text-sm font-medium text-black transition hover:bg-red-50 hover:text-[#A71920]"
            >
              Início
            </Link>

            <Link
              href="/carrinho"
              onClick={() => setMenuAberto(false)}
              className="block rounded-lg px-3 py-3 text-sm font-medium text-black transition hover:bg-red-50 hover:text-[#A71920]"
            >
              Carrinho
            </Link>

            <Link
              href="/minha-conta"
              onClick={() => setMenuAberto(false)}
              className="block rounded-lg px-3 py-3 text-sm font-medium text-black transition hover:bg-red-50 hover:text-[#A71920]"
            >
              Minha conta
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
