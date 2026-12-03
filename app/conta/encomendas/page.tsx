
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { getClientSession } from "@/lib/client-session";
import EncomendasCliente from "@/app/components/EncomendasCliente";



export default async function EncomendasPage() {
  await connection();

  const sessao = await getClientSession();

  if (!sessao) {
    redirect("/conta/acesso?redirect=%2Fconta%2Fencomendas");
  }

  const cliente = await prisma.user.findUnique({
    where: {
      id: sessao.userId,
    },
    select: {
      name: true,
      email: true,
      phone: true,
      active: true,
      role: true,
    },
  });

  if (!cliente || !cliente.active || cliente.role !== "CLIENTE") {
    redirect("/conta/acesso?redirect=%2Fconta%2Fencomendas");
  }

  return (
    <EncomendasCliente
      nome={cliente.name}
      email={cliente.email}
      telefone={cliente.phone}
    />
  );
}
