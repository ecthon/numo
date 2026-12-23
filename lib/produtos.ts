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

/* A persistência agora é o banco local (lib/servidor/banco.ts);
   interpretarProdutos acima só é usado na migração dos dados antigos
   do navegador. */


export function novoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `produto-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}
