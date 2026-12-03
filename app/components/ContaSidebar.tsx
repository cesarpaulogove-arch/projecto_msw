
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import {
  LayoutDashboard,
  UserRound,
  ShoppingBag,
  History,
  Heart,
  ShoppingCart,
  MapPin,
  CreditCard,
  Activity,
  ShieldCheck,
  LogOut,
  Loader2,
  X,
} from "lucide-react";

type ContaSidebarProps = {
  nome?: string;
  email?: string | null;
  telefone?: string | null;
  mobile?: boolean;
  mobileOpen?: boolean;
  onClose?: () => void;
};

const grupos = [
  {
    titulo: "GERAL",
    itens: [
      { nome: "Visão geral", href: "/conta", icon: LayoutDashboard },
      { nome: "Meu perfil", href: "/conta/perfil", icon: UserRound },
    ],
  },
  {
    titulo: "COMPRAS",
    itens: [
      { nome: "Minhas encomendas", href: "/conta/encomendas", icon: ShoppingBag },
      { nome: "Histórico de encomendas", href: "/conta/historicos", icon: History },
      { nome: "Meu carrinho", href: "/carrinho", icon: ShoppingCart },
      { nome: "Produtos favoritos", href: "/conta/favoritos", icon: Heart },
      { nome: "Endereços de entrega", href: "/conta/enderecos", icon: MapPin },
    ],
  },
  {
    titulo: "CONTA E SEGURANÇA",
    itens: [
      { nome: "Histórico de pagamentos", href: "/conta/pagamentos", icon: CreditCard },
      { nome: "Histórico de actividades", href: "/conta/actividades", icon: Activity },
      { nome: "Segurança", href: "/conta/seguranca", icon: ShieldCheck },
    ],
  },
];

export default function ContaSidebar({
  nome,
  email,
  telefone,
  mobile = false,
  mobileOpen = false,
  onClose,
}: ContaSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [aSair, setASair] = useState(false);
  const [erro, setErro] = useState("");

  async function terminarSessao() {
    if (aSair) return;

    setASair(true);
    setErro("");

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || data?.success === false) {
        throw new Error(
          data?.error || "Não foi possível terminar a sessão."
        );
      }

      window.dispatchEvent(new Event("msw-auth-changed"));

      router.replace("/conta/acesso");
      router.refresh();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Ocorreu um erro ao terminar a sessão."
      );
      setASair(false);
    }
  }

  const conteudo = (
    <div className="flex h-full flex-col">
      {/* IDENTIDADE */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link
          href="/"
          onClick={onClose}
          className="text-xl font-black tracking-wide text-white"
        >
          MSW <span className="text-[#B65A70]">BUSINESS</span>
        </Link>

        {mobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className="rounded-lg p-2 text-gray-300 hover:bg-white/10"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* CLIENTE */}
      <div className="border-b border-white/10 p-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#701F32] text-lg font-bold text-white">
          {nome?.trim()?.charAt(0)?.toUpperCase() || "C"}
        </div>

        <p className="mt-3 truncate text-sm font-bold text-white">
          {nome || "Cliente"}
        </p>

        <p className="mt-1 truncate text-xs text-gray-400">
          {email || telefone || "Conta de cliente"}
        </p>

        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Cliente
        </span>
      </div>

      {/* NAVEGAÇÃO */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {grupos.map((grupo) => (
          <div key={grupo.titulo}>
            <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.16em] text-gray-500">
              {grupo.titulo}
            </p>

            <div className="space-y-1">
              {grupo.itens.map((item) => {
                const Icon = item.icon;

                const activo =
                  pathname === item.href ||
                  (item.href !== "/conta" &&
                    pathname.startsWith(`${item.href}/`));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                      activo
                        ? "bg-[#701F32] text-white shadow-lg shadow-black/10"
                        : "text-gray-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon size={18} />
                    <span>{item.nome}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* TERMINAR SESSÃO */}
      <div className="border-t border-white/10 p-4">
        {erro && (
          <p
            role="alert"
            className="mb-3 rounded-lg bg-red-500/10 p-2 text-xs text-red-300"
          >
            {erro}
          </p>
        )}

        <button
          type="button"
          onClick={terminarSessao}
          disabled={aSair}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-gray-300 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
        >
          {aSair ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <LogOut size={18} />
          )}

          {aSair ? "A terminar sessão..." : "Terminar sessão"}
        </button>
      </div>
    </div>
  );

  // A versão móvel só existe visualmente quando é aberta.
  if (mobile) {
    if (!mobileOpen) return null;

    return (
      <div className="fixed inset-0 z-50 lg:hidden">
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={onClose}
          className="absolute inset-0 bg-black/60"
        />

        <aside className="relative h-full w-[290px] max-w-[85vw] bg-[#071B2D] shadow-2xl">
          {conteudo}
        </aside>
      </div>
    );
  }

  // Versão desktop.
  return (
    <aside className="hidden min-h-[760px] overflow-hidden rounded-2xl bg-[#071B2D] lg:sticky lg:top-6 lg:flex lg:flex-col">
      {conteudo}
    </aside>
  );
}
