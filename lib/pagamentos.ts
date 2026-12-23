export type FormaPagamento = "pix" | "cartao" | "dinheiro"

export const FORMAS_PAGAMENTO: FormaPagamento[] = [
  "pix",
  "cartao",
  "dinheiro",
]

export const ROTULOS_PAGAMENTO: Record<FormaPagamento, string> = {
  pix: "Pix",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
}

/**
 * Uma parte do pagamento aplicada numa forma. Num pagamento dividido
 * há uma linha por forma (ex.: Pix R$ 10 + Dinheiro R$ 13); o troco
 * nunca entra aqui — ele é só a diferença do que o cliente entregou
 * em espécie, não receita.
 */
export interface PagamentoAplicado {
  forma: FormaPagamento
  valorCentavos: number
}

/** Pagamento completo de um valor devido, já com o troco calculado. */
export interface PagamentoRecebido {
  pagamentos: PagamentoAplicado[]
  /** Quanto o cliente entregou em espécie; null se não foi informado. */
  entregueDinheiroCentavos: number | null
  /** entregue − parte aplicada em dinheiro; 0 quando não há troco. */
  trocoCentavos: number
}

export function ehFormaPagamento(valor: unknown): valor is FormaPagamento {
  return valor === "pix" || valor === "cartao" || valor === "dinheiro"
}

export function ehPagamentoAplicado(
  valor: unknown
): valor is PagamentoAplicado {
  if (typeof valor !== "object" || valor === null) return false
  const p = valor as Record<string, unknown>
  return (
    ehFormaPagamento(p.forma) &&
    typeof p.valorCentavos === "number" &&
    Number.isInteger(p.valorCentavos) &&
    p.valorCentavos > 0
  )
}

/**
 * Junta linhas da mesma forma somando os valores e ordena na ordem
 * canônica (Pix, Cartão, Dinheiro). Linhas inválidas são descartadas.
 */
export function normalizarPagamentos(
  pagamentos: PagamentoAplicado[]
): PagamentoAplicado[] {
  const porForma = new Map<FormaPagamento, number>()
  for (const pagamento of pagamentos) {
    if (!ehPagamentoAplicado(pagamento)) continue
    porForma.set(
      pagamento.forma,
      (porForma.get(pagamento.forma) ?? 0) + pagamento.valorCentavos
    )
  }
  return FORMAS_PAGAMENTO.filter((forma) => porForma.has(forma)).map(
    (forma) => ({ forma, valorCentavos: porForma.get(forma) as number })
  )
}

export function totalPagamentos(pagamentos: PagamentoAplicado[]): number {
  return pagamentos.reduce((soma, p) => soma + p.valorCentavos, 0)
}

export function valorNaForma(
  pagamentos: PagamentoAplicado[],
  forma: FormaPagamento
): number {
  return pagamentos
    .filter((p) => p.forma === forma)
    .reduce((soma, p) => soma + p.valorCentavos, 0)
}

/** "Pix", "Pix + Dinheiro", "Pix + Cartão + Dinheiro". */
export function rotuloPagamentos(pagamentos: PagamentoAplicado[]): string {
  const formas = normalizarPagamentos(pagamentos).map(
    (p) => ROTULOS_PAGAMENTO[p.forma]
  )
  return formas.length > 0 ? formas.join(" + ") : "—"
}

export function calcularTroco(
  entregueDinheiroCentavos: number | null,
  pagamentos: PagamentoAplicado[]
): number {
  if (entregueDinheiroCentavos === null) return 0
  return Math.max(
    0,
    entregueDinheiroCentavos - valorNaForma(pagamentos, "dinheiro")
  )
}

/**
 * Valida um pagamento (simples ou dividido) contra o valor devido.
 * A soma aplicada precisa igualar o devido; o excesso em espécie só
 * entra como troco, via `entregueDinheiroCentavos`. Retorna o erro
 * em pt-BR ou null.
 */
export function validarPagamentoRecebido(
  devidoCentavos: number,
  pagamentos: PagamentoAplicado[],
  entregueDinheiroCentavos: number | null = null
): string | null {
  if (!Number.isInteger(devidoCentavos) || devidoCentavos <= 0) {
    return "Informe um valor válido, ex.: 25,00."
  }
  if (pagamentos.length === 0) {
    return "Escolha pelo menos uma forma de pagamento."
  }
  for (const pagamento of pagamentos) {
    if (
      !ehFormaPagamento(pagamento.forma) ||
      !Number.isInteger(pagamento.valorCentavos) ||
      pagamento.valorCentavos <= 0
    ) {
      return "Cada forma precisa ter um valor maior que zero."
    }
  }
  const formas = new Set(pagamentos.map((p) => p.forma))
  if (formas.size !== pagamentos.length) {
    return "Junte os valores da mesma forma numa linha só."
  }

  const total = totalPagamentos(pagamentos)
  if (total < devidoCentavos) {
    return "Ainda falta parte do pagamento."
  }
  if (total > devidoCentavos) {
    return "A soma das formas passou do valor devido."
  }

  if (entregueDinheiroCentavos !== null) {
    const emDinheiro = valorNaForma(pagamentos, "dinheiro")
    if (emDinheiro === 0) {
      return "Troco só existe quando parte do pagamento é em dinheiro."
    }
    if (
      !Number.isInteger(entregueDinheiroCentavos) ||
      entregueDinheiroCentavos < emDinheiro
    ) {
      return "O valor entregue em dinheiro é menor que a parte em dinheiro."
    }
  }
  return null
}

/** Monta o registro do pagamento já normalizado e com troco calculado. */
export function montarPagamentoRecebido(
  pagamentos: PagamentoAplicado[],
  entregueDinheiroCentavos: number | null = null
): PagamentoRecebido {
  const normalizados = normalizarPagamentos(pagamentos)
  const trocoCentavos = calcularTroco(
    entregueDinheiroCentavos,
    normalizados
  )
  return {
    pagamentos: normalizados,
    // Sem troco, o entregue é só a parte aplicada; guardar null evita
    // exibir "entregou" quando o operador nem informou nada.
    entregueDinheiroCentavos:
      trocoCentavos > 0 ? entregueDinheiroCentavos : null,
    trocoCentavos,
  }
}

/**
 * Lê os campos de pagamento de um registro salvo, aceitando o formato
 * antigo (formaPagamento única, sem troco) e o novo (lista de linhas).
 * `totalCentavos` é o valor do registro, usado para montar a linha
 * única dos dados antigos. Retorna null se não der para aproveitar.
 */
export function interpretarPagamentoSalvo(
  registro: Record<string, unknown>,
  totalCentavos: number
): PagamentoRecebido | null {
  if (Array.isArray(registro.pagamentos)) {
    const pagamentos = normalizarPagamentos(
      registro.pagamentos.filter(ehPagamentoAplicado)
    )
    if (pagamentos.length === 0) return null
    const trocoCentavos =
      typeof registro.trocoCentavos === "number" &&
      Number.isInteger(registro.trocoCentavos) &&
      registro.trocoCentavos >= 0
        ? registro.trocoCentavos
        : 0
    const entregue =
      typeof registro.entregueDinheiroCentavos === "number" &&
      Number.isInteger(registro.entregueDinheiroCentavos) &&
      registro.entregueDinheiroCentavos >= 0
        ? registro.entregueDinheiroCentavos
        : trocoCentavos > 0
          ? valorNaForma(pagamentos, "dinheiro") + trocoCentavos
          : null
    return {
      pagamentos,
      entregueDinheiroCentavos: trocoCentavos > 0 ? entregue : null,
      trocoCentavos,
    }
  }

  // Formato antigo: uma forma só, valor é o total do registro.
  if (ehFormaPagamento(registro.formaPagamento) && totalCentavos > 0) {
    return {
      pagamentos: [
        { forma: registro.formaPagamento, valorCentavos: totalCentavos },
      ],
      entregueDinheiroCentavos: null,
      trocoCentavos: 0,
    }
  }
  return null
}
