
"use client";

import { useState } from "react";
import {
  UserRound,
  Mail,
  Phone,
  CalendarDays,
  ShieldCheck,
  CheckCircle2,
  Clock3,
  Loader2,
  Save,
} from "lucide-react";

type Cliente = {
  id: string;
  name: string;
  email: string;
  phone: string;
  phoneVerifiedAt: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
};

export default function PerfilCliente({
  cliente,
}: {
  cliente: Cliente;
}) {
  const [nome, setNome] = useState(cliente.name);
  const [email] = useState(cliente.email);
  const [telefone] = useState(cliente.phone);

  const [aGuardar, setAGuardar] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");

  async function guardarPerfil() {
    setAGuardar(true);
    setMensagem("");
    setErro("");

    try {
      const response = await fetch("/api/conta/perfil", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({ nome }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Não foi possível actualizar o perfil.");
      }

      setMensagem("Nome actualizado com sucesso.");
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Ocorreu um erro inesperado."
      );
    } finally {
      setAGuardar(false);
    }
  }

  function formatarData(data: string) {
    return new Intl.DateTimeFormat("pt-MZ", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date(data));
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#701F32]">
          Minha conta
        </p>

        <h1 className="mt-2 text-2xl font-black text-[#071B2D] sm:text-3xl">
          Meu perfil
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Consulta e gere as informações pessoais da tua conta.
        </p>
      </div>

      {/* CARTÃO DE IDENTIDADE */}
      <div className="rounded-2xl bg-[#071B2D] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#701F32] text-3xl font-black">
            {cliente.name.charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
              Conta de cliente
            </p>

            <h2 className="mt-1 truncate text-xl font-black">
              {cliente.name}
            </h2>

            <p className="mt-1 break-all text-sm text-gray-400">
              {cliente.email}
            </p>

            <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
              <CheckCircle2 size={14} />
              Conta activa
            </span>
          </div>
        </div>
      </div>

      {/* DADOS PESSOAIS */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-[#701F32]/10 p-3 text-[#701F32]">
            <UserRound size={21} />
          </div>

          <div>
            <h2 className="font-bold text-[#071B2D]">
              Informações pessoais
            </h2>
            <p className="text-xs text-gray-500">
              Dados associados à tua conta.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Nome completo
            </label>

            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={100}
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-[#701F32] focus:ring-2 focus:ring-[#701F32]/10"
              placeholder="O teu nome completo"
            />
          </div>

          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
              <Mail size={16} />
              Email
            </label>

            <input
              value={email}
              readOnly
              className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-500"
            />

            <p className="mt-2 flex items-center gap-2 text-xs">
              {cliente.emailVerifiedAt ? (
                <span className="text-emerald-600">
                  <CheckCircle2 size={14} className="inline" /> Email verificado
                </span>
              ) : (
                <span className="text-amber-600">
                  <Clock3 size={14} className="inline" /> Email não verificado
                </span>
              )}
            </p>
          </div>

          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
              <Phone size={16} />
              Telefone
            </label>

            <input
              value={telefone}
              readOnly
              className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-500"
            />

            <p className="mt-2 flex items-center gap-2 text-xs">
              {cliente.phoneVerifiedAt ? (
                <span className="text-emerald-600">
                  <CheckCircle2 size={14} className="inline" /> Telefone verificado
                </span>
              ) : (
                <span className="text-amber-600">
                  <Clock3 size={14} className="inline" /> Telefone não verificado
                </span>
              )}
            </p>
          </div>
        </div>

        {erro && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-600">
            {erro}
          </p>
        )}

        {mensagem && (
          <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
            {mensagem}
          </p>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={guardarPerfil}
            disabled={aGuardar || !nome.trim() || nome.trim() === cliente.name}
            className="inline-flex items-center gap-2 rounded-xl bg-[#701F32] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#571727] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {aGuardar ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Save size={17} />
            )}

            {aGuardar ? "A guardar..." : "Guardar alterações"}
          </button>
        </div>
      </div>

      {/* INFORMAÇÕES DA CONTA */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-[#071B2D]">
            <ShieldCheck size={21} />
          </div>

          <div>
            <h2 className="font-bold text-[#071B2D]">
              Informações da conta
            </h2>
            <p className="text-xs text-gray-500">
              Detalhes do registo.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-gray-100 pt-5">
          <div className="flex items-center gap-3">
            <CalendarDays size={19} className="text-gray-400" />
            <span className="text-sm text-gray-600">
              Membro desde
            </span>
          </div>

          <span className="text-right text-sm font-bold text-[#071B2D]">
            {formatarData(cliente.createdAt)}
          </span>
        </div>
      </div>
    </div>
  );
}
