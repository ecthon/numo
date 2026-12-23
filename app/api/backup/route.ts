import { connection } from "next/server"

import { montarBackup, validarBackup } from "@/lib/estado"
import { importarEstado, obterEstado } from "@/lib/servidor/banco"

/**
 * Backup manual: GET baixa o arquivo JSON versionado com todos os
 * dados; POST importa um arquivo desses substituindo os dados atuais
 * (a tela pede confirmação explícita antes). Este formato é a base do
 * backup automático na nuvem da Fase 2.
 */

export async function GET() {
  await connection()
  try {
    const { estado, meta } = obterEstado()
    if (!meta.inicializado) {
      return Response.json(
        { erro: "O banco local ainda não foi inicializado." },
        { status: 409 }
      )
    }
    const backup = montarBackup(estado)
    const data = backup.exportadoEm.slice(0, 10)
    return new Response(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="numo-backup-${data}.json"`,
      },
    })
  } catch (erro) {
    const mensagem =
      erro instanceof Error ? erro.message : "Não consegui gerar o backup."
    return Response.json({ erro: mensagem }, { status: 400 })
  }
}

export async function POST(request: Request) {
  try {
    const corpo: unknown = await request.json()
    const resultado = validarBackup(corpo)
    if (!resultado.ok) {
      return Response.json({ erro: resultado.erro }, { status: 400 })
    }
    return Response.json(importarEstado(resultado.estado))
  } catch (erro) {
    const mensagem =
      erro instanceof Error
        ? erro.message
        : "Não consegui importar o backup."
    return Response.json({ erro: mensagem }, { status: 400 })
  }
}
