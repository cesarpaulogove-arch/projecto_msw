import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getClientSession } from "@/lib/client-session";
import ContaDashboard from "../components/ContaDashboard";


export default async function ContaPage() {
  await connection();

  const sessao = await getClientSession();

  if (!sessao) {
    redirect("/conta/acesso");
  }

  return <ContaDashboard />;
}