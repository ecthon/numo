import type { AjusteEspecie } from "./ajustes-especie"
import { totalComanda, type Comanda } from "./comandas"
import type { FormaPagamento, PagamentoAplicado } from "./pagamentos"
import type { PagamentoFiado } from "./fiado"
import { fundoDoDia, type FundoCaixa } from "./fundos-caixa"
import type { LancamentoSaidaCaixa } from "./lancamentos-caixa"
import { totalVendaAvulsa, type VendaAvulsa } from "./vendas-avulsas"

export interface TotalFormaPagamento {
  quantidade: number
  totalCentavos: number
}

/**
 * Um movimento do caixa: comanda fechada no dia, venda avulsa
 * (venda rápida, inclusive a cancelada, visível mas fora dos
 * totais), pagamento de fiado recebido no dia, saída lançada no dia
 * (retirada/despesa) ou ajuste manual de espécie. O pagamento de fiado entra no caixa do dia em
 * que o cliente acertou, não no dia em que a comanda fechou. A saída
 * não diminui o Recebido: a venda aconteceu, o dinheiro só saiu
 * depois. O ajuste de espécie só mexe no saldo da gaveta.
 */
export type MovimentoCaixa =
  | {
      tipo: "comanda"
      comanda: Comanda
      ocorridoEm: string
      totalCentavos: number
    }
  | {
      tipo: "venda-avulsa"
      venda: VendaAvulsa
      ocorridoEm: string
      totalCentavos: number
    }
  | {
      tipo: "pagamento-fiado"
      pagamento: PagamentoFiado
      ocorridoEm: string
      totalCentavos: number
    }
  | {
      tipo: "saida-caixa"
      lancamento: LancamentoSaidaCaixa
      ocorridoEm: string
      totalCentavos: number
    }
  | {
      tipo: "ajuste-especie"
      ajuste: AjusteEspecie
      ocorridoEm: string
      /** Com sinal: adicionar positivo, retirar negativo. */
      totalCentavos: number
    }

export interface ResumoCaixa {
  /** Movimentos do dia, do mais recente pro mais antigo. */
  movimentos: MovimentoCaixa[]
  /**
   * Dinheiro que entrou no dia: comandas pagas, vendas avulsas e
   * pagamentos de fiado recebidos no dia.
   */
  recebidoCentavos: number
  /** Parte do recebido que veio de pagamentos de fiado. */
  recebidoFiadoCentavos: number
  /** Parte do recebido que veio de vendas avulsas (venda rápida). */
  recebidoVendasAvulsasCentavos: number
  porForma: Record<FormaPagamento, TotalFormaPagamento>
  /**
   * Soma das comandas fechadas em fiado no dia. Não é dinheiro que
   * entrou: é valor a receber, gerado naquele dia.
   */
  fiadoGeradoCentavos: number
  /** Saídas do dia (retiradas + despesas); não mexem no Recebido. */
  saidasCentavos: number
  saidasRetiradaCentavos: number
  saidasDespesaCentavos: number
  /** Parte das saídas que saiu em espécie (mexe na gaveta). */
  saidasDinheiroCentavos: number
  quantidadeSaidas: number
  /** Recebido menos saídas do dia. O fundo não entra aqui. */
  saldoDiaCentavos: number
  /**
   * Fundo de troco lançado para o dia exibido, em centavos; null =
   * ninguém lançou naquele dia (diferente de lançar zero, "abri sem
   * fundo"). O fundo não é receita: não mexe em recebido, quebra por
   * forma, ticket médio nem saldo do dia.
   */
  fundoCentavos: number | null
  /** Dinheiro aplicado recebido no dia exibido. */
  dinheiroRecebidoCentavos: number
  /** Ajustes de espécie do dia exibido, somados com sinal. */
  ajustesEspecieCentavos: number
  quantidadeAjustesEspecie: number
  /**
   * Base do saldo da gaveta: o fundo contado mais recente vigente até
   * o fim do dia exibido. Null = nenhum fundo lançado ainda (base
   * zero, só os movimentos registrados contam).
   */
  gavetaBaseCentavos: number | null
  /** Dia do fundo que é a base; null sem base. */
  gavetaBaseDia: string | null
  /** Entradas em espécie depois da base, até o fim do dia exibido. */
  gavetaEntradasDinheiroCentavos: number
  /** Saídas em dinheiro depois da base, até o fim do dia exibido. */
  gavetaSaidasDinheiroCentavos: number
  /** Ajustes de espécie depois da base, com sinal. */
  gavetaAjustesCentavos: number
  /**
   * Dinheiro na gaveta: base (fundo contado mais recente) + entradas
   * em espécie posteriores à base − saídas em dinheiro posteriores +
   * ajustes de espécie posteriores. Pix/cartão nunca entram, troco já
   * está líquido no valor aplicado e fundo novo vira base sem somar
   * o passado de novo. Num dia passado, é o saldo ao fim daquele dia.
   */
  dinheiroGavetaCentavos: number
  quantidadePagas: number
  /** Vendas avulsas válidas do dia (canceladas não contam). */
  quantidadeVendasAvulsas: number
  /** Vendas avulsas canceladas lançadas no dia, só para exibição. */
  quantidadeVendasAvulsasCanceladas: number
  quantidadePagamentosFiado: number
  quantidadeFiado: number
  quantidadeFechadas: number
  /**
   * Ticket médio das vendas do dia — comandas pagas + vendas
   * avulsas, cada uma contando como uma venda; pagamento de fiado
   * não entra. Null se não houve venda.
   */
  ticketMedioCentavos: number | null
  /** Comandas ainda abertas agora (independe do dia selecionado). */
  abertasQuantidade: number
  abertasTotalCentavos: number
}

/** Chave do dia no fuso local do aparelho: "2026-12-22". */
export function chaveDiaLocal(data: Date): string {
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, "0")
  const dia = String(data.getDate()).padStart(2, "0")
  return `${ano}-${mes}-${dia}`
}

/**
 * Desloca o dia mantendo o calendário local (virada de mês/ano e
 * horário de verão ficam por conta do construtor de Date).
 */
export function deslocarDia(data: Date, dias: number): Date {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias)
}

function noDiaLocal(iso: string | null, chaveDia: string): boolean {
  if (iso === null) return false
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return false
  return chaveDiaLocal(data) === chaveDia
}

/** Movimentos do caixa do dia, do mais recente pro mais antigo. */
export function movimentosDoDia(
  comandas: Comanda[],
  dia: Date,
  pagamentosFiado: PagamentoFiado[] = [],
  lancamentosCaixa: LancamentoSaidaCaixa[] = [],
  ajustesEspecie: AjusteEspecie[] = [],
  vendasAvulsas: VendaAvulsa[] = []
): MovimentoCaixa[] {
  const chaveDia = chaveDiaLocal(dia)
  const movimentos: MovimentoCaixa[] = []

  for (const comanda of comandas) {
    if (comanda.status === "aberta") continue
    if (!noDiaLocal(comanda.fechadaEm, chaveDia)) continue
    movimentos.push({
      tipo: "comanda",
      comanda,
      ocorridoEm: comanda.fechadaEm as string,
      totalCentavos: totalComanda(comanda),
    })
  }
  for (const venda of vendasAvulsas) {
    // A venda (mesmo cancelada depois) mora no dia em que foi
    // lançada: cancelar corrige aquele dia, sem criar movimento
    // novo no dia do cancelamento.
    if (!noDiaLocal(venda.criadaEm, chaveDia)) continue
    movimentos.push({
      tipo: "venda-avulsa",
      venda,
      ocorridoEm: venda.criadaEm,
      totalCentavos: totalVendaAvulsa(venda),
    })
  }
  for (const pagamento of pagamentosFiado) {
    if (!noDiaLocal(pagamento.pagoEm, chaveDia)) continue
    movimentos.push({
      tipo: "pagamento-fiado",
      pagamento,
      ocorridoEm: pagamento.pagoEm,
      totalCentavos: pagamento.valorCentavos,
    })
  }

  for (const lancamento of lancamentosCaixa) {
    if (!noDiaLocal(lancamento.criadoEm, chaveDia)) continue
    movimentos.push({
      tipo: "saida-caixa",
      lancamento,
      ocorridoEm: lancamento.criadoEm,
      totalCentavos: lancamento.valorCentavos,
    })
  }

  for (const ajuste of ajustesEspecie) {
    if (!noDiaLocal(ajuste.criadoEm, chaveDia)) continue
    movimentos.push({
      tipo: "ajuste-especie",
      ajuste,
      ocorridoEm: ajuste.criadoEm,
      totalCentavos: ajuste.valorCentavos,
    })
  }

  return movimentos.sort((a, b) => b.ocorridoEm.localeCompare(a.ocorridoEm))
}

function dinheiroAplicado(pagamentos: PagamentoAplicado[]): number {
  return pagamentos
    .filter((pagamento) => pagamento.forma === "dinheiro")
    .reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0)
}

interface SaldoGaveta {
  baseCentavos: number | null
  baseDia: string | null
  entradasDinheiroCentavos: number
  saidasDinheiroCentavos: number
  ajustesCentavos: number
  saldoCentavos: number
}

/**
 * Saldo em espécie mantido pelo sistema, ao fim do dia exibido.
 *
 * A base é o fundo contado mais recente vigente até então — pelo
 * instante em que foi lançado ou corrigido, e só de dia até o
 * exibido. Só movimentos em dinheiro posteriores a esse instante
 * somam/subtraem: o que entrou antes já estava dentro da contagem,
 * então fundo novo (nova contagem) vira base sem dupla contagem.
 * Sem nenhum fundo, a base é zero e contam todos os movimentos
 * registrados até o fim do dia.
 */
function calcularSaldoGaveta(
  comandas: Comanda[],
  pagamentosFiado: PagamentoFiado[],
  lancamentosCaixa: LancamentoSaidaCaixa[],
  fundosCaixa: FundoCaixa[],
  ajustesEspecie: AjusteEspecie[],
  dia: Date,
  vendasAvulsas: VendaAvulsa[] = []
): SaldoGaveta {
  const chaveDia = chaveDiaLocal(dia)
  // Fim do dia exibido (exclusivo): meia-noite local do dia seguinte.
  const fimDoDia = deslocarDia(dia, 1).getTime()

  let base: { fundo: FundoCaixa; instante: number } | null = null
  for (const fundo of fundosCaixa) {
    if (fundo.dia > chaveDia) continue
    const instante = new Date(fundo.corrigidoEm ?? fundo.lancadoEm).getTime()
    if (Number.isNaN(instante) || instante >= fimDoDia) continue
    if (
      base === null ||
      instante > base.instante ||
      (instante === base.instante && fundo.dia > base.fundo.dia)
    ) {
      base = { fundo, instante }
    }
  }
  const desde = base ? base.instante : Number.NEGATIVE_INFINITY
  const conta = (iso: string | null): boolean => {
    if (iso === null) return false
    const instante = new Date(iso).getTime()
    return !Number.isNaN(instante) && instante > desde && instante < fimDoDia
  }

  let entradas = 0
  for (const comanda of comandas) {
    if (comanda.status !== "paga") continue
    if (conta(comanda.fechadaEm)) entradas += dinheiroAplicado(comanda.pagamentos)
  }
  for (const pagamento of pagamentosFiado) {
    if (conta(pagamento.pagoEm)) entradas += dinheiroAplicado(pagamento.pagamentos)
  }
  for (const venda of vendasAvulsas) {
    // Cancelada não entra na gaveta; o troco já está líquido no
    // valor aplicado em dinheiro.
    if (venda.canceladaEm !== null) continue
    if (conta(venda.criadaEm)) entradas += dinheiroAplicado(venda.pagamentos)
  }
  let saidas = 0
  for (const lancamento of lancamentosCaixa) {
    if (lancamento.forma !== "dinheiro") continue
    if (conta(lancamento.criadoEm)) saidas += lancamento.valorCentavos
  }
  let ajustes = 0
  for (const ajuste of ajustesEspecie) {
    if (conta(ajuste.criadoEm)) ajustes += ajuste.valorCentavos
  }

  const baseCentavos = base ? base.fundo.valorCentavos : null
  return {
    baseCentavos,
    baseDia: base ? base.fundo.dia : null,
    entradasDinheiroCentavos: entradas,
    saidasDinheiroCentavos: saidas,
    ajustesCentavos: ajustes,
    saldoCentavos: (baseCentavos ?? 0) + entradas - saidas + ajustes,
  }
}

export function resumirCaixa(
  comandas: Comanda[],
  dia: Date,
  pagamentosFiado: PagamentoFiado[] = [],
  lancamentosCaixa: LancamentoSaidaCaixa[] = [],
  fundosCaixa: FundoCaixa[] = [],
  ajustesEspecie: AjusteEspecie[] = [],
  vendasAvulsas: VendaAvulsa[] = []
): ResumoCaixa {
  const movimentos = movimentosDoDia(
    comandas,
    dia,
    pagamentosFiado,
    lancamentosCaixa,
    ajustesEspecie,
    vendasAvulsas
  )
  const porForma: Record<FormaPagamento, TotalFormaPagamento> = {
    pix: { quantidade: 0, totalCentavos: 0 },
    cartao: { quantidade: 0, totalCentavos: 0 },
    dinheiro: { quantidade: 0, totalCentavos: 0 },
  }

  let recebidoCentavos = 0
  let recebidoFiadoCentavos = 0
  let recebidoVendasAvulsasCentavos = 0
  let recebidoComandasCentavos = 0
  let fiadoGeradoCentavos = 0
  let quantidadePagas = 0
  let quantidadeVendasAvulsas = 0
  let quantidadeVendasAvulsasCanceladas = 0
  let quantidadePagamentosFiado = 0
  let quantidadeFiado = 0
  let quantidadeFechadas = 0
  let saidasCentavos = 0
  let saidasRetiradaCentavos = 0
  let saidasDespesaCentavos = 0
  let saidasDinheiroCentavos = 0
  let quantidadeSaidas = 0
  let ajustesEspecieCentavos = 0
  let quantidadeAjustesEspecie = 0

  function somarPorForma(pagamentos: PagamentoAplicado[]) {
    for (const pagamento of pagamentos) {
      porForma[pagamento.forma].quantidade += 1
      porForma[pagamento.forma].totalCentavos += pagamento.valorCentavos
    }
  }

  for (const movimento of movimentos) {
    const total = movimento.totalCentavos
    if (movimento.tipo === "venda-avulsa") {
      if (movimento.venda.canceladaEm !== null) {
        // Cancelada fica visível nos movimentos, fora de tudo:
        // recebido, quebra por forma, ticket e gaveta.
        quantidadeVendasAvulsasCanceladas += 1
        continue
      }
      recebidoCentavos += total
      recebidoVendasAvulsasCentavos += total
      quantidadeVendasAvulsas += 1
      somarPorForma(movimento.venda.pagamentos)
      continue
    }
    if (movimento.tipo === "pagamento-fiado") {
      // Dinheiro que entrou hoje, mesmo a comanda sendo de outro dia.
      // Só o aplicado por forma conta; troco não é receita.
      recebidoCentavos += total
      recebidoFiadoCentavos += total
      quantidadePagamentosFiado += 1
      somarPorForma(movimento.pagamento.pagamentos)
      continue
    }
    if (movimento.tipo === "ajuste-especie") {
      // Ajuste de notas/moedas só mexe no saldo da gaveta: recebido,
      // saídas, quebra por forma e saldo do dia ficam intactos.
      ajustesEspecieCentavos += total
      quantidadeAjustesEspecie += 1
      continue
    }
    if (movimento.tipo === "saida-caixa") {
      // Saída não é venda negativa: Recebido e quebra por forma de
      // vendas ficam intactos; ela entra só nas saídas/saldo/gaveta.
      saidasCentavos += total
      quantidadeSaidas += 1
      if (movimento.lancamento.tipo === "retirada") {
        saidasRetiradaCentavos += total
      } else {
        saidasDespesaCentavos += total
      }
      if (movimento.lancamento.forma === "dinheiro") {
        saidasDinheiroCentavos += total
      }
      continue
    }
    quantidadeFechadas += 1
    const { comanda } = movimento
    if (comanda.status === "paga") {
      recebidoCentavos += total
      recebidoComandasCentavos += total
      quantidadePagas += 1
      // Pagamento dividido soma cada linha na sua forma; troco fora.
      somarPorForma(comanda.pagamentos)
    } else if (comanda.status === "fiado") {
      fiadoGeradoCentavos += total
      quantidadeFiado += 1
    }
  }

  const abertas = comandas.filter((comanda) => comanda.status === "aberta")
  const fundo = fundoDoDia(fundosCaixa, chaveDiaLocal(dia))
  const gaveta = calcularSaldoGaveta(
    comandas,
    pagamentosFiado,
    lancamentosCaixa,
    fundosCaixa,
    ajustesEspecie,
    dia,
    vendasAvulsas
  )

  return {
    movimentos,
    recebidoCentavos,
    recebidoFiadoCentavos,
    recebidoVendasAvulsasCentavos,
    porForma,
    fiadoGeradoCentavos,
    saidasCentavos,
    saidasRetiradaCentavos,
    saidasDespesaCentavos,
    saidasDinheiroCentavos,
    quantidadeSaidas,
    saldoDiaCentavos: recebidoCentavos - saidasCentavos,
    fundoCentavos: fundo ? fundo.valorCentavos : null,
    dinheiroRecebidoCentavos: porForma.dinheiro.totalCentavos,
    ajustesEspecieCentavos,
    quantidadeAjustesEspecie,
    gavetaBaseCentavos: gaveta.baseCentavos,
    gavetaBaseDia: gaveta.baseDia,
    gavetaEntradasDinheiroCentavos: gaveta.entradasDinheiroCentavos,
    gavetaSaidasDinheiroCentavos: gaveta.saidasDinheiroCentavos,
    gavetaAjustesCentavos: gaveta.ajustesCentavos,
    dinheiroGavetaCentavos: gaveta.saldoCentavos,
    quantidadePagas,
    quantidadeVendasAvulsas,
    quantidadeVendasAvulsasCanceladas,
    quantidadePagamentosFiado,
    quantidadeFiado,
    quantidadeFechadas,
    // Ticket médio das vendas: comanda paga e venda avulsa contam
    // uma venda cada; pagamento de fiado não entra.
    ticketMedioCentavos:
      quantidadePagas + quantidadeVendasAvulsas > 0
        ? Math.round(
            (recebidoComandasCentavos + recebidoVendasAvulsasCentavos) /
              (quantidadePagas + quantidadeVendasAvulsas)
          )
        : null,
    abertasQuantidade: abertas.length,
    abertasTotalCentavos: abertas.reduce(
      (soma, comanda) => soma + totalComanda(comanda),
      0
    ),
  }
}
