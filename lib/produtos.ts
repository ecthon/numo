export const CATEGORIAS = [
  "Refeição",
  "Bebida",
  "Doce",
  "Sobremesa",
  "Outro",
] as const

export type Categoria = (typeof CATEGORIAS)[number]

export interface Produto {
  id: string
  nome: string
  /** Preço em centavos, para não ter erro de ponto flutuante. */
  precoCentavos: number
  categoria: Categoria
  ativo: boolean
}

export const CHAVE_PRODUTOS = "numo:produtos:v1"

/**
 * Itens que a cantina vende, com preços de exemplo editáveis.
 * Só entram na primeira abertura (chave ainda não existe no aparelho);
 * se a lista for esvaziada depois, ela continua vazia.
 */
export const PRODUTOS_INICIAIS: Produto[] = [
  {
    id: "seed-almoco",
    nome: "Almoço",
    precoCentavos: 1800,
    categoria: "Refeição",
    ativo: true,
  },
  {
    id: "seed-refrigerante",
    nome: "Refrigerante",
    precoCentavos: 600,
    categoria: "Bebida",
    ativo: true,
  },
  {
    id: "seed-agua",
    nome: "Água",
    precoCentavos: 300,
    categoria: "Bebida",
    ativo: true,
  },
  {
    id: "seed-bombom",
    nome: "Bombom",
    precoCentavos: 200,
    categoria: "Doce",
    ativo: true,
  },
  {
    id: "seed-sobremesa",
    nome: "Sobremesa",
    precoCentavos: 800,
    categoria: "Sobremesa",
    ativo: true,
  },
]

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

function ehProduto(valor: unknown): valor is Produto {
  if (typeof valor !== "object" || valor === null) return false
  const p = valor as Record<string, unknown>
  return (
    typeof p.id === "string" &&
    typeof p.nome === "string" &&
    typeof p.precoCentavos === "number" &&
    Number.isInteger(p.precoCentavos) &&
    typeof p.categoria === "string" &&
    (CATEGORIAS as readonly string[]).includes(p.categoria) &&
    typeof p.ativo === "boolean"
  )
}

/**
 * Lê o conteúdo bruto salvo. `null` significa "nunca inicializado"
 * (primeira abertura → semear); uma lista vazia salva continua vazia.
 */
export function interpretarProdutos(bruto: string | null): Produto[] {
  if (bruto === null) return PRODUTOS_INICIAIS
  try {
    const dados: unknown = JSON.parse(bruto)
    if (!Array.isArray(dados)) return []
    return dados.filter(ehProduto)
  } catch {
    return []
  }
}

/* ------------------------------------------------------------------ */
/* Loja externa sobre o localStorage (para useSyncExternalStore)       */
/* ------------------------------------------------------------------ */

const ouvintes = new Set<() => void>()

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function assinarProdutos(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  const aoMudarOutraAba = (evento: StorageEvent) => {
    if (evento.key === CHAVE_PRODUTOS) ouvinte()
  }
  window.addEventListener("storage", aoMudarOutraAba)
  return () => {
    ouvintes.delete(ouvinte)
    window.removeEventListener("storage", aoMudarOutraAba)
  }
}

/** Snapshot bruto; no servidor é `null` (a tela mostra o estado inicial). */
export function lerProdutosBruto(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_PRODUTOS)
  } catch {
    return null
  }
}

export function lerProdutosServidor(): string | null {
  return null
}

export function salvarProdutos(produtos: Produto[]) {
  try {
    window.localStorage.setItem(CHAVE_PRODUTOS, JSON.stringify(produtos))
  } catch {
    // Aparelho sem espaço/permissão: a lista continua na tela nesta sessão.
  }
  avisar()
}

/** Na primeira abertura, grava os itens de exemplo uma única vez. */
export function semearSePreciso() {
  if (lerProdutosBruto() === null) {
    salvarProdutos(PRODUTOS_INICIAIS)
  }
}

export function novoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `produto-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}
