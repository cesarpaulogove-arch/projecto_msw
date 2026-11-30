
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Loader2,
} from "lucide-react";

type AuthResponse = {
  success?: boolean;
  role?: "CLIENTE" | "GESTOR";
  error?: string;
  message?: string;
};

type Modo = "entrar" | "criar";

export default function AuthForm() {
  const router = useRouter();

  const [modo, setModo] = useState<Modo>("entrar");
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  const [erro, setErro] = useState("");

  const [form, setForm] = useState({
    identificador: "",
    senha: "",
  });

  const inputClass =
    "w-full rounded-lg border border-gray-200 bg-white py-3 pl-11 pr-12 text-sm text-gray-900 placeholder:text-gray-400 opacity-100 outline-none transition focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100";

  function atualizarCampo(
    campo: keyof typeof form,
    valor: string
  ) {
    setForm((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  }

  function obterDestino(): string {
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect");

    if (!redirect) return "/";

    try {
      const destino = new URL(
        redirect,
        window.location.origin
      );

      if (destino.origin !== window.location.origin) {
        return "/";
      }

      return (
        destino.pathname +
        destino.search +
        destino.hash
      );
    } catch {
      return "/";
    }
  }

  function normalizarTelefone(valor: string) {
    return valor.replace(/[\s()-]/g, "");
  }

  function identificadorEhEmail(valor: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      valor.trim()
    );
  }

  function mudarModo(novoModo: Modo) {
    if (loading || loadingGoogle) return;

    setModo(novoModo);
    setErro("");
    setMostrarSenha(false);
  }

  async function submeterLogin(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setErro("");

    if (loading || loadingGoogle) return;

    const identificador = form.identificador.trim();
    const senha = form.senha;

    if (!identificador) {
      setErro(
        "Introduz o teu email ou número de telemóvel."
      );
      return;
    }

    if (!senha.trim()) {
      setErro("Introduz a tua palavra-passe.");
      return;
    }

    if (senha.length > 128) {
      setErro(
        "A palavra-passe não pode ultrapassar 128 caracteres."
      );
      return;
    }

    let dadosEnvio: {
      email?: string;
      telefone?: string;
      password: string;
    };

    if (identificadorEhEmail(identificador)) {
      dadosEnvio = {
        email: identificador.toLowerCase(),
        password: senha,
      };
    } else {
      const telefone = normalizarTelefone(identificador);

      if (!/^\+[1-9]\d{7,14}$/.test(telefone)) {
        setErro(
          "Introduz um email válido ou um número de telemóvel com indicativo internacional. Exemplo: +258841234567."
        );
        return;
      }

      dadosEnvio = {
        telefone,
        password: senha,
      };
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify(dadosEnvio),
      });

      const data: AuthResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Não foi possível iniciar sessão."
        );
      }

      if (
        data.success !== true ||
        (data.role !== "GESTOR" &&
          data.role !== "CLIENTE")
      ) {
        throw new Error(
          "Resposta de autenticação inválida."
        );
      }

      window.dispatchEvent(
        new Event("msw-auth-changed")
      );

      const destino =
        data.role === "GESTOR"
          ? "/admin/dashboard"
          : obterDestino();

      router.replace(destino);
      router.refresh();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar sessão."
      );
    } finally {
      setLoading(false);
    }
  }

  function entrarComGoogle() {
    if (loading || loadingGoogle) return;

    setErro("");
    setLoadingGoogle(true);

    const params = new URLSearchParams({
      mode: modo === "entrar" ? "login" : "register",
      redirect: obterDestino(),
    });

    window.location.assign(
      `/api/auth/google?${params.toString()}`
    );
  }

  return (
    <main className="flex min-h-[calc(100vh-100px)] items-center justify-center bg-gray-50 px-4 py-12">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-xl md:grid-cols-2">

        {/* PAINEL INFORMATIVO */}

        <section className="hidden flex-col justify-between bg-[#071B2D] p-10 text-white md:flex">
          <div>
            <Link
              href="/"
              className="text-2xl font-black tracking-wide"
            >
              MSW{" "}
              <span className="text-cyan-400">
                BUSINESS
              </span>
            </Link>

            <div className="mt-20">
              <h1 className="text-3xl font-bold leading-tight">
                Tecnologia e componentes para os teus projectos.
              </h1>

              <p className="mt-5 text-sm leading-7 text-gray-300">
                Acede à tua conta para acompanhares as tuas
                compras, encomendas e informações.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm text-gray-300">
            <ShieldCheck
              className="text-cyan-400"
              size={22}
            />
            Acesso protegido
          </div>
        </section>

        {/* ÁREA DE AUTENTICAÇÃO */}

        <section className="p-6 sm:p-10">

          {/* LOGÓTIPO MOBILE */}

          <div className="mb-7 md:hidden">
            <Link
              href="/"
              className="text-xl font-black tracking-wide text-[#071B2D]"
            >
              MSW{" "}
              <span className="text-cyan-600">
                BUSINESS
              </span>
            </Link>
          </div>

          {/* ALTERNAR ENTRE ENTRAR E CRIAR CONTA */}

          <div className="mb-8 grid grid-cols-2 rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => mudarModo("entrar")}
              disabled={loading || loadingGoogle}
              className={`rounded-lg px-4 py-3 text-sm font-bold transition ${
                modo === "entrar"
                  ? "bg-white text-[#071B2D] shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Entrar
            </button>

            <button
              type="button"
              onClick={() => mudarModo("criar")}
              disabled={loading || loadingGoogle}
              className={`rounded-lg px-4 py-3 text-sm font-bold transition ${
                modo === "criar"
                  ? "bg-white text-[#071B2D] shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Criar conta
            </button>
          </div>

          {/* CABEÇALHO */}

          <div className="mb-7">
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-700">
              Minha conta
            </span>

            <h2 className="mt-2 text-2xl font-bold text-[#071B2D]">
              {modo === "entrar"
                ? "Bem-vindo de volta"
                : "Criar uma nova conta"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              {modo === "entrar"
                ? "Entra com o teu email ou número de telemóvel e palavra-passe."
                : "Para criares uma conta MSW BUSINESS, começa por autenticar-te com a tua conta Google."}
            </p>
          </div>

          {/* FORMULÁRIO DE ENTRADA */}

          {modo === "entrar" && (
            <>
              <form
                onSubmit={submeterLogin}
                className="space-y-5"
              >
                <div>
                  <label
                    htmlFor="identificador"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Email ou número de telemóvel
                  </label>

                  <div className="relative">
                    <User
                      size={19}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />

                    <input
                      id="identificador"
                      required
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={form.identificador}
                      onChange={(e) =>
                        atualizarCampo(
                          "identificador",
                          e.target.value
                        )
                      }
                      placeholder="Email ou +258841234567"
                      className={inputClass}
                      style={{ colorScheme: "light" }}
                      disabled={loading || loadingGoogle}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="senha-login"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Palavra-passe
                  </label>

                  <div className="relative">
                    <Lock
                      size={19}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />

                    <input
                      id="senha-login"
                      required
                      type={mostrarSenha ? "text" : "password"}
                      autoComplete="current-password"
                      maxLength={128}
                      value={form.senha}
                      onChange={(e) =>
                        atualizarCampo("senha", e.target.value)
                      }
                      placeholder="Introduz a tua palavra-passe"
                      className={inputClass}
                      style={{ colorScheme: "light" }}
                      disabled={loading || loadingGoogle}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setMostrarSenha((anterior) => !anterior)
                      }
                      aria-label={
                        mostrarSenha
                          ? "Ocultar palavra-passe"
                          : "Mostrar palavra-passe"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-900"
                    >
                      {mostrarSenha ? (
                        <EyeOff size={19} />
                      ) : (
                        <Eye size={19} />
                      )}
                    </button>
                  </div>
                </div>

                {erro && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {erro}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || loadingGoogle}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#071B2D] py-3.5 text-sm font-bold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2
                        size={19}
                        className="animate-spin"
                      />
                      A iniciar sessão...
                    </>
                  ) : (
                    <>
                      Entrar na conta
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>

              {/* ENTRADA COM GOOGLE */}

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>

                <div className="relative flex justify-center">
                  <span className="bg-white px-3 text-xs text-gray-400">
                    OU
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={entrarComGoogle}
                disabled={loading || loadingGoogle}
                className="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loadingGoogle ? (
                  <>
                    <Loader2
                      size={19}
                      className="animate-spin"
                    />
                    A ligar ao Google...
                  </>
                ) : (
                  <>
                    <span
                      className="text-lg font-bold text-[#4285F4]"
                      aria-hidden="true"
                    >
                      G
                    </span>
                    Entrar com Google
                  </>
                )}
              </button>
            </>
          )}

          {/* CRIAR CONTA: EXCLUSIVAMENTE GOOGLE */}

          {modo === "criar" && (
            <div className="space-y-5">

              <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    size={22}
                    className="mt-0.5 shrink-0 text-cyan-700"
                  />

                  <div>
                    <p className="text-sm font-bold text-[#071B2D]">
                      Registo protegido com Google
                    </p>

                    <p className="mt-1 text-sm leading-6 text-gray-600">
                      Primeiro, confirma a tua identidade através
                      do Google. Depois, poderás preencher o teu
                      nome, número de telemóvel e definir a tua
                      palavra-passe MSW BUSINESS.
                    </p>
                  </div>
                </div>
              </div>

              {erro && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {erro}
                </div>
              )}

              <button
                type="button"
                onClick={entrarComGoogle}
                disabled={loading || loadingGoogle}
                className="flex w-full items-center justify-center gap-3 rounded-lg bg-[#071B2D] py-3.5 text-sm font-bold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loadingGoogle ? (
                  <>
                    <Loader2
                      size={19}
                      className="animate-spin"
                    />
                    A ligar ao Google...
                  </>
                ) : (
                  <>
                    <span
                      className="text-xl font-bold text-white"
                      aria-hidden="true"
                    >
                      G
                    </span>

                    Continuar com Google

                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              <p className="text-center text-xs leading-5 text-gray-500">
                Após a autenticação Google, será apresentado
                o formulário para completares o teu registo.
              </p>
            </div>
          )}

          {/* NOTA DE SEGURANÇA */}

          <p className="mt-7 text-center text-xs leading-5 text-gray-500">
            {modo === "entrar"
              ? "A entrada com Google também exige a palavra-passe da tua conta MSW BUSINESS."
              : "A conta só será criada depois de preencheres e confirmares os teus dados."}
          </p>

          <p className="mt-5 text-center text-xs text-gray-400">
            Ao continuar, concordas com as condições de utilização
            da MSW BUSINESS.
          </p>
        </section>
      </div>
    </main>
  );
}
