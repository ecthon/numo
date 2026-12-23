/**
 * Ajuste manual de espécie: notas/moedas que entram ou saem da gaveta
 * sem ser venda, fiado ou saída do caixa — reforço de troco miúdo,
 * retirada de notas, ajuste de contagem.
 *
 * O valor é guardado com sinal: adicionar é positivo, retirar é
 * negativo. Ajuste só mexe no saldo "Dinheiro na gaveta": não é
 * receita, não é despesa e não muda Recebido, quebra por forma,
 * ticket médio, Saídas nem Saldo do dia. Retirada para comprar ou
 * pagar alguma coisa continua sendo "Nova saída" (retirada/despesa).
 */
export type TipoAjusteEspecie = "adicionar" | "retirar"

export const ROTULOS_AJUSTE_ESPECIE: Record<TipoAjusteEspecie, string> = {
  adicionar: "Adicionar",
  retirar: "Retirar",
}

export interface AjusteEspecie {
  id: string
  tipo: TipoAjusteEspecie
  /** Com sinal: adicionar > 0, retirar < 0. Nunca zero. */
  valorCentavos: number
  motivo: string
  criadoEm: string
}

/** Valida o ajuste; retorna os erros por campo (vazio = válido). */
export function validarAjusteEspecie(
  valorCentavos: number | null,
  motivo: string
): { valor?: string; motivo?: string } {
  const erros: { valor?: string; motivo?: string } = {}
  if (valorCentavos === null) {
    erros.valor = "Informe um valor válido, ex.: 20,00."
  } else if (valorCentavos <= 0) {
    erros.valor = "O valor precisa ser maior que zero."
  }
  if (!motivo.trim()) {
    erros.motivo = "Informe o motivo do ajuste."
  }
  return erros
}

export function novoIdAjusteEspecie(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `ajuste-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

/** `valorCentavos` é a magnitude digitada; o sinal vem do tipo. */
export function criarAjusteEspecie(
  tipo: TipoAjusteEspecie,
  valorCentavos: number,
  motivo: string,
  agora: Date = new Date(),
  id: string = novoIdAjusteEspecie()
): AjusteEspecie {
  return {
    id,
    tipo,
    valorCentavos: tipo === "adicionar" ? valorCentavos : -valorCentavos,
    motivo: motivo.trim(),
    criadoEm: agora.toISOString(),
  }
}

/** Remove um ajuste lançado errado; os demais ficam como estão. */
export function excluirAjusteEspecie(
  ajustes: AjusteEspecie[],
  id: string
): AjusteEspecie[] {
  return ajustes.filter((ajuste) => ajuste.id !== id)
}
