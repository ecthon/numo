import { connection } from "next/server"

import {
  BancoJaInicializadoError,
  ConflitoRevisaoError,
  obterEstado,
  salvarEstado,
} from "@/lib/servidor/banco"

/**
 * API local do estado do Numo. Só é chamada pelo próprio app rodando
 * no PC da cantina (127.0.0.1); nenhuma requisição externa.
 * `connection()` impede o Next de tentar ler o banco no build.
 */

function erroResposta(erro: unknown): Response {
  if (erro instanceof ConflitoRevisaoError) {
    return Response.json({ erro: erro.message }, { status: 409 })
  }
  if (erro instanceof BancoJaInicializadoError) {
    return Response.json({ erro: erro.message }, { status: 409 })
  }
  const mensagem =
    erro instanceof Error
      ? erro.message
      : "Não consegui falar com o banco local."
  return Response.json({ erro: mensagem }, { status: 400 })
}

export async function GET() {
  await connection()
  try {
    return Response.json(obterEstado())
  } catch (erro) {
    return erroResposta(erro)
  }
}

export async function PUT(request: Request) {
  try {
    const corpo: unknown = await request.json()
    if (
      typeof corpo !== "object" ||
      corpo === null ||
      !("estado" in corpo) ||
      !("revisao" in corpo) ||
      typeof (corpo as { revisao: unknown }).revisao !== "number"
    ) {
      return Response.json(
        { erro: "Pedido de gravação em formato inválido." },
        { status: 400 }
      )
    }
    const { estado, revisao } = corpo as { estado: unknown; revisao: number }
    return Response.json(salvarEstado(estado, revisao))
  } catch (erro) {
    return erroResposta(erro)
  }
}
