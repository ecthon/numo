"use client"

import { Button } from "@/components/ui/button"
import type { Categoria } from "@/lib/produtos"

export type FiltroCategoria = Categoria | "Todas"

/**
 * Filtro por categoria em pílulas roláveis, sempre com "Todas" na
 * frente. Quem chama decide a lista: Produtos passa todas as
 * categorias; a comanda, só as que têm produto ativo.
 */
export function FiltroCategorias({
  categorias,
  filtro,
  onMudar,
  ariaLabel,
}: {
  categorias: readonly Categoria[]
  filtro: FiltroCategoria
  onMudar: (filtro: FiltroCategoria) => void
  ariaLabel: string
}) {
  return (
    <div
      className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      role="group"
      aria-label={ariaLabel}
    >
      {(["Todas", ...categorias] as FiltroCategoria[]).map((categoria) => (
        <Button
          key={categoria}
          type="button"
          variant={filtro === categoria ? "default" : "secondary"}
          onClick={() => onMudar(categoria)}
          aria-pressed={filtro === categoria}
          className={
            filtro === categoria
              ? "h-11 shrink-0 rounded-full bg-lime-300 px-4 text-[15px] text-neutral-900 hover:bg-lime-300"
              : "h-11 shrink-0 rounded-full px-4 text-[15px]"
          }
        >
          {categoria}
        </Button>
      ))}
    </div>
  )
}
