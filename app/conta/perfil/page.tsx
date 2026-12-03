
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";
import PerfilCliente from "./componentes/PerfilCliente";

async function PerfilConteudo() {
  // Aguarda uma ligação real do pedido antes de aceder
  // à sessão e a valores dinâmicos como Date.now().
  await connection();

  const sessao = await getClientSession();

  if (!sessao) {
    redirect("/conta/acesso");
  }

  const cliente = await prisma.user.findUnique({
    where: {
      id: sessao.userId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      phoneVerifiedAt: true,
      emailVerifiedAt: true,
      createdAt: true,
    },
  });

  if (!cliente) {
    redirect("/conta/acesso");
  }

  return (
    <PerfilCliente
      cliente={{
        ...cliente,
        createdAt: cliente.createdAt.toISOString(),
        phoneVerifiedAt:
          cliente.phoneVerifiedAt?.toISOString() ?? null,
        emailVerifiedAt:
          cliente.emailVerifiedAt?.toISOString() ?? null,
      }}
    />
  );
}

export default function PerfilPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[400px] items-center justify-center">
          <p className="text-sm text-slate-500">
            A carregar o teu perfil...
          </p>
        </div>
      }
    >
      <PerfilConteudo />
    </Suspense>
  );
}
