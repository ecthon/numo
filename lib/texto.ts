/**
 * Texto para busca e comparação: sem acento e em caixa baixa,
 * para "João", "joao" e "JOÃO" caírem no mesmo resultado.
 */
export function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
}
