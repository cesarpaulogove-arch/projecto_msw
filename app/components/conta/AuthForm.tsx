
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
  Mail,
  Phone,
  UserPlus,
} from "lucide-react";

type AuthResponse = {
  success?: boolean;
  role?: "CLIENTE" | "GESTOR";
  error?: string;
  message?: string;
};

type Modo = "entrar" | "criar";

const INITIAL_FORM = {
  identificador: "",
  nome: "",
  email: "",
  telefone: "",
  senha: "",
  confirmarSenha: "",
};

export default function AuthForm() {
  const router = useRouter();

  const [modo, setModo] = useState<Modo>("entrar");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false);

  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const [form, setForm] = useState(INITIAL_FORM);

  const inputClass =
  "block h-12 w-full appearance-none rounded-lg border border-gray-300 bg-white py-3 pl-11 pr-12 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:opacity-100 opacity-100 outline-none shadow-sm transition-colors focus:border-[#701F32] focus:bg-white focus:ring-2 focus:ring-[#701F32]/20 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-700 disabled:opacity-100";
  function atualizarCampo(
    campo: keyof typeof form,
    valor: string
  ) {
    setForm((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  }

  // =====================================================
  // DESTINO APÓS AUTENTICAÇÃO
  // =====================================================

  function obterDestino(): string {
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect");

    // Sem destino específico, abrir a conta do cliente.
    if (!redirect || redirect.trim() === "" || redirect === "/") {
      return "/conta";
    }

    try {
      const destino = new URL(
        redirect,
        window.location.origin
      );

      // Impedir redireccionamento para domínios externos.
      if (destino.origin !== window.location.origin) {
        return "/conta";
      }

      const caminho =
        destino.pathname +
        destino.search +
        destino.hash;

      // Não deixar que "/" substitua o painel do cliente.
      return caminho === "/" ? "/conta" : caminho;
    } catch {
      return "/conta";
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
    if (loading) return;

    setModo(novoModo);
    setErro("");
    setSucesso("");
    setMostrarSenha(false);
    setMostrarConfirmacao(false);
  }

  // =====================================================
  // TRATAR RESPOSTAS DA API
  // =====================================================

  async function lerRespostaAuth(
    response: Response
  ): Promise<AuthResponse> {
    const contentType =
      response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      const texto = await response.text();

      console.error("Resposta não JSON:", {
        status: response.status,
        url: response.url,
        resposta: texto.slice(0, 500),
      });

      throw new Error(
        `O servidor devolveu uma resposta inesperada (HTTP ${response.status}). Verifica a rota da API.`
      );
    }

    try {
      return await response.json();
    } catch {
      throw new Error(
        "O servidor devolveu uma resposta JSON inválida."
      );
    }
  }

  // =====================================================
  // VALIDAR REGISTO
  // =====================================================


function validarRegisto() {
  const nome = form.nome.trim();
  const email = form.email.trim().toLowerCase();
  const telefone = normalizarTelefone(form.telefone);

  if (nome.length < 3 || nome.length > 100) {
    return "Introduz um nome completo válido.";
  }

  if (!identificadorEhEmail(email) || email.length > 254) {
    return "Introduz um endereço de email válido.";
  }

  if (!/^\+[1-9]\d{7,14}$/.test(telefone)) {
    return "Introduz um número de telefone válido com indicativo internacional. Exemplo: +258841234567.";
  }

  if (form.senha.length < 9 || form.senha.length > 128) {
    return "A palavra-passe deve ter entre 9 e 128 caracteres.";
  }

  if (form.senha !== form.confirmarSenha) {
    return "As palavras-passe não coincidem.";
  }

  return "";
}

  // =====================================================
  // LOGIN
  // =====================================================

  async function submeterLogin(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setErro("");
    setSucesso("");

    if (loading) return;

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

      const data = await lerRespostaAuth(response);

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

      // GESTOR vai para administração.
      // CLIENTE vai para a conta ou destino solicitado.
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

  // =====================================================
  // REGISTO
  // =====================================================

  async function submeterRegisto(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setErro("");
    setSucesso("");

    if (loading) return;

    const erroValidacao = validarRegisto();

    if (erroValidacao) {
      setErro(erroValidacao);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/registo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({
          nome: form.nome.trim(),
          email: form.email.trim().toLowerCase(),
          telefone: normalizarTelefone(form.telefone),
          password: form.senha,
          confirmarPassword: form.confirmarSenha,
        }),
      });

      const data = await lerRespostaAuth(response);

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "Não foi possível criar a conta."
        );
      }

      if (data.success !== true) {
        throw new Error(
          data.error ||
            data.message ||
            "Não foi possível confirmar a criação da conta."
        );
      }

      window.dispatchEvent(
        new Event("msw-auth-changed")
      );

      setForm(INITIAL_FORM);
      setMostrarSenha(false);
      setMostrarConfirmacao(false);

      setSucesso(
        data.message ||
          "Conta criada com sucesso!"
      );

      // A API já cria a sessão do cliente.
      const destino = obterDestino();

      router.replace(destino);
      router.refresh();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Ocorreu um erro ao criar a conta."
      );
    } finally {
      setLoading(false);
    }
  }

  // =====================================================
  // INTERFACE
  // =====================================================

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
              <span className="text-[#701F32]">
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
              className="text-[#701F32]"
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
              <span className="text-[#701F32]">
                BUSINESS
              </span>
            </Link>
          </div>

          {/* ALTERNAR ENTRE ENTRAR E CRIAR CONTA */}

          <div className="mb-8 grid grid-cols-2 rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => mudarModo("entrar")}
              disabled={loading}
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
              disabled={loading}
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
                : "Preenche os teus dados para criares a tua conta MSW BUSINESS."}
            </p>
          </div>

          {/* FORMULÁRIO DE ENTRADA */}

          {modo === "entrar" && (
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
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#701F32]"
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
                    disabled={loading}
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
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#701F32]"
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
                    disabled={loading}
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
                    className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-md p-1 text-gray-700 hover:bg-gray-100 hover:text-[#701F32] focus:outline-none focus:ring-2 focus:ring-[#701F32]/30"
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

              {sucesso && (
                <div
                  role="status"
                  className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
                >
                  {sucesso}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#071B2D] py-3.5 text-sm font-bold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2
                      size={19}
                      className="animate-spin text-[#701F32]"
                    />
                    A iniciar sessão...
                  </>
                ) : (
                  <>
                    Entrar na conta
                    <ArrowRight size={18} className="text-[#701F32]" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* FORMULÁRIO DE REGISTO */}

          {modo === "criar" && (
            <form
              onSubmit={submeterRegisto}
              className="space-y-4"
            >

              {/* NOME */}

              <div>
                <label
                  htmlFor="nome"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Nome completo *
                </label>

                <div className="relative">
                  <User
                    size={19}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#701F32]"
                  />

                  <input
                    id="nome"
                    type="text"
                    required
                    minLength={3}
                    maxLength={100}
                    autoComplete="name"
                    value={form.nome}
                    onChange={(e) =>
                      atualizarCampo("nome", e.target.value)
                    }
                    placeholder="Introduz o teu nome completo"
                    className={inputClass}
                    disabled={loading}
                  />
                </div>
              </div>

              {/* EMAIL */}

              <div>
                <label
                  htmlFor="email-registo"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Email *
                </label>

                <div className="relative">
                  <Mail
                    size={19}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#701F32]"
                  />

                  <input
                    id="email-registo"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    autoCapitalize="none"
                    value={form.email}
                    onChange={(e) =>
                      atualizarCampo("email", e.target.value)
                    }
                    placeholder="exemplo@email.com"
                    className={inputClass}
                    disabled={loading}
                  />
                </div>
              </div>

              {/* TELEFONE */}

              <div>
                <label
                  htmlFor="telefone"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Contacto telefónico *
                </label>

                <div className="relative">
                  <Phone
                    size={19}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#701F32]"
                  />

                  <input
                    id="telefone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={form.telefone}
                    onChange={(e) =>
                      atualizarCampo("telefone", e.target.value)
                    }
                    placeholder="+258841234567"
                    className={inputClass}
                    disabled={loading}
                  />
                </div>

                <p className="mt-1 text-xs text-gray-400">
                  Inclui o indicativo internacional.
                </p>
              </div>

              {/* PALAVRA-PASSE */}

              <div>
                <label
                  htmlFor="senha-registo"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Palavra-passe *
                </label>

                <div className="relative">
                  <Lock
                    size={19}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#701F32]"
                  />

                  <input
                    id="senha-registo"
                    type={mostrarSenha ? "text" : "password"}
                    required
                    minLength={9}
                    maxLength={128}
                    autoComplete="new-password"
                    value={form.senha}
                    onChange={(e) =>
                      atualizarCampo("senha", e.target.value)
                    }
                    placeholder="Mínimo de 9 caracteres"
                    className={inputClass}
                    disabled={loading}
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

              {/* CONFIRMAR PALAVRA-PASSE */}

              <div>
                <label
                  htmlFor="confirmar-senha"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Confirmar palavra-passe *
                </label>

                <div className="relative">
                  <Lock
                    size={19}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#701F32]"
                  />

                  <input
                    id="confirmar-senha"
                    type={
                      mostrarConfirmacao ? "text" : "password"
                    }
                    required
                    maxLength={128}
                    autoComplete="new-password"
                    value={form.confirmarSenha}
                    onChange={(e) =>
                      atualizarCampo(
                        "confirmarSenha",
                        e.target.value
                      )
                    }
                    placeholder="Repete a tua palavra-passe"
                    className={inputClass}
                    disabled={loading}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setMostrarConfirmacao(
                        (anterior) => !anterior
                      )
                    }
                    aria-label={
                      mostrarConfirmacao
                        ? "Ocultar confirmação"
                        : "Mostrar confirmação"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-900"
                  >
                    {mostrarConfirmacao ? (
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
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#071B2D] py-3.5 text-sm font-bold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2
                      size={19}
                      className="animate-spin text-[#701F32]"
                    />
                    A criar conta...
                  </>
                ) : (
                  <>
                    <UserPlus size={18} className="text-[#701F32]" />
                    Criar conta
                    <ArrowRight size={18} className="text-[#701F32]" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* NOTA DE SEGURANÇA */}

          <div className="mt-7 flex items-center justify-center gap-2 text-xs text-gray-500">
            <ShieldCheck
              size={16}
              className="text-[#701F32]"
            />
            Os teus dados são protegidos.
          </div>

          <p className="mt-5 text-center text-xs text-gray-400">
            Ao continuar, concordas com as condições de utilização
            da MSW BUSINESS.
          </p>
        </section>
      </div>
    </main>
  );
}
