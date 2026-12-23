/**
 * Formatação para exibição e conversão dos campos de valor:
 * moeda, data e horário, sempre em pt-BR. Antes cada tela/lib
 * tinha o seu pedaço (moeda em produtos, horário em comandas,
 * data em fiado, dia extenso em caixa); agora é um lugar só.
 */

const formatoReal = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
})

export function formatarPreco(precoCentavos: number): string {
  return formatoReal.format(precoCentavos / 100)
}

/** "18,00" a partir de centavos, para preencher o campo de edição. */
export function precoParaCampo(precoCentavos: number): string {
  return (precoCentavos / 100).toFixed(2).replace(".", ",")
}

/**
 * Converte o texto digitado em centavos. Aceita "18", "18,5", "18,50",
 * "18.50", "1.234,56" e "R$ 18,00". Retorna null se não for um preço válido.
 */
export function campoParaCentavos(texto: string): number | null {
  const limpo = texto.replace(/[R$\s]/g, "")
  if (!limpo) return null

  let normalizado: string
  if (limpo.includes(",")) {
    // Vírgula é o decimal; pontos são separadores de milhar.
    normalizado = limpo.replace(/\./g, "").replace(",", ".")
  } else {
    normalizado = limpo
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null

  const valor = Number(normalizado)
  if (!Number.isFinite(valor)) return null
  return Math.round(valor * 100)
}

/** "2026-12-23" -> "23/12", sem passar por fuso. */
export function formatarDiaCurto(chaveDia: string): string {
  const [, mes, dia] = chaveDia.split("-")
  return `${dia}/${mes}`
}

/** Valor com sinal explícito: "+R$ 20,00" / "−R$ 5,00". */
export function formatarComSinal(centavos: number): string {
  if (centavos === 0) return formatarPreco(0)
  return `${centavos > 0 ? "+" : "−"}${formatarPreco(Math.abs(centavos))}`
}

const formatoHorario = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
})

export function formatarHorario(iso: string): string {
  return formatoHorario.format(new Date(iso))
}

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
})

/** "22/12/2026" */
export function formatarData(iso: string): string {
  return formatoData.format(new Date(iso))
}

const formatoDiaExtenso = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

/** "Terça-feira, 22 de dezembro de 2026" */
export function formatarDiaExtenso(data: Date): string {
  const texto = formatoDiaExtenso.format(data)
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
