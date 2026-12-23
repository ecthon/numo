import { chaveDiaLocal } from "./caixa"
import { totalComanda, type Comanda, type StatusComanda } from "./comandas"
import { formatarDiaExtenso, formatarHorario } from "./formatacao"

/**
 * Relatório das comandas de um dia (base do PDF baixado na aba de
 * Comandas): comandas abertas naquele dia no fuso local, em ordem de
 * abertura, com subtotal por status. A soma total é só das válidas
 * (abertas + fechadas paga/fiado); canceladas vão à parte, com
 * quantidade e valor, fora do total — decisão do ecthon.
 */

export const ROTULOS_STATUS_COMANDA: Record<StatusComanda, string> = {
  aberta: "Aberta",
  paga: "Fechada (paga)",
  fiado: "Fechada (fiado)",
  cancelada: "Cancelada",
}

export interface LinhaRelatorioComanda {
  cliente: string
  status: StatusComanda
  statusRotulo: string
  /** "14:32" no fuso local. */
  horarioAbertura: string
  valorCentavos: number
}

export interface SubtotalStatus {
  status: StatusComanda
  rotulo: string
  quantidade: number
  totalCentavos: number
}

export interface RelatorioComandasDia {
  /** Chave do dia local: "2026-12-23". */
  dia: string
  /** "Quarta-feira, 23 de dezembro de 2026". */
  diaExtenso: string
  linhas: LinhaRelatorioComanda[]
  /**
   * Um por status válido presente no dia (aberta/paga/fiado).
   * Cancelada não entra aqui: ela vai só na linha à parte.
   */
  subtotais: SubtotalStatus[]
  /** Soma das válidas (tudo menos canceladas). */
  totalValidasCentavos: number
  quantidadeValidas: number
  canceladasQuantidade: number
  canceladasTotalCentavos: number
}

const ORDEM_STATUS: StatusComanda[] = ["aberta", "paga", "fiado", "cancelada"]

/** Data local a partir da chave "2026-12-23", sem passar por fuso. */
export function dataDaChaveDia(chaveDia: string): Date {
  const [ano, mes, dia] = chaveDia.split("-").map(Number)
  return new Date(ano, (mes ?? 1) - 1, dia ?? 1)
}

export function relatorioComandasDoDia(
  comandas: Comanda[],
  chaveDia: string
): RelatorioComandasDia {
  const doDia = comandas
    .filter((comanda) => {
      const abertura = new Date(comanda.abertaEm)
      return (
        !Number.isNaN(abertura.getTime()) &&
        chaveDiaLocal(abertura) === chaveDia
      )
    })
    .sort(
      (a, b) =>
        a.abertaEm.localeCompare(b.abertaEm) ||
        a.cliente.localeCompare(b.cliente, "pt-BR")
    )

  const linhas: LinhaRelatorioComanda[] = doDia.map((comanda) => ({
    cliente: comanda.cliente,
    status: comanda.status,
    statusRotulo: ROTULOS_STATUS_COMANDA[comanda.status],
    horarioAbertura: formatarHorario(comanda.abertaEm),
    valorCentavos: totalComanda(comanda),
  }))

  const subtotais: SubtotalStatus[] = ORDEM_STATUS.map((status) => {
    const doStatus = linhas.filter((linha) => linha.status === status)
    return {
      status,
      rotulo: ROTULOS_STATUS_COMANDA[status],
      quantidade: doStatus.length,
      totalCentavos: doStatus.reduce(
        (soma, linha) => soma + linha.valorCentavos,
        0
      ),
    }
  }).filter(
    (subtotal) => subtotal.quantidade > 0 && subtotal.status !== "cancelada"
  )

  const canceladasLinhas = linhas.filter((l) => l.status === "cancelada")
  const validas = linhas.filter((linha) => linha.status !== "cancelada")

  return {
    dia: chaveDia,
    diaExtenso: formatarDiaExtenso(dataDaChaveDia(chaveDia)),
    linhas,
    subtotais,
    totalValidasCentavos: validas.reduce(
      (soma, linha) => soma + linha.valorCentavos,
      0
    ),
    quantidadeValidas: validas.length,
    canceladasQuantidade: canceladasLinhas.length,
    canceladasTotalCentavos: canceladasLinhas.reduce(
      (soma, linha) => soma + linha.valorCentavos,
      0
    ),
  }
}
