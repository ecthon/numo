import {
  BancoJaInicializadoError,
  inicializarBanco,
} from "@/lib/servidor/banco"

/**
 * Primeira gravação do banco local: migração dos dados que estavam no
 * navegador ou seed dos produtos de exemplo. Se o banco já tiver
 * dados, responde 409 e não sobrescreve nada.
 */
export async function POST(request: Request) {
  try {
    const corpo: unknown = await request.json()
    if (
      typeof corpo !== "object" ||
      corpo === null ||
      !("estado" in corpo) ||
      !("origem" in corpo) ||
      ((corpo as { origem: unknown }).origem !== "migracao" &&
        (corpo as { origem: unknown }).origem !== "seed")
    ) {
      return Response.json(
        { erro: "Pedido de inicialização em formato inválido." },
        { status: 400 }
      )
    }
    const { estado, origem } = corpo as {
      estado: unknown
      origem: "migracao" | "seed"
    }
    return Response.json(inicializarBanco(estado, origem))
  } catch (erro) {
    if (erro instanceof BancoJaInicializadoError) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    const mensagem =
      erro instanceof Error
        ? erro.message
        : "Não consegui inicializar o banco local."
    return Response.json({ erro: mensagem }, { status: 400 })
  }
}
