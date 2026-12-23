"use client"

import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Alert02Icon, DatabaseIcon } from "@hugeicons/core-free-icons"

import { carregarDados, useDados } from "@/lib/dados-cliente"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Carrega os dados do banco local na abertura e segura as telas até
 * eles chegarem — sem piscar lista vazia nem estado errado. Erro de
 * comunicação aparece com botão de tentar de novo; erro de gravação
 * aparece como faixa no topo, sem apagar o que está na tela.
 */
export function ProvedorDados({ children }: { children: React.ReactNode }) {
  const { status, estado, erro, salvando } = useDados()

  React.useEffect(() => {
    void carregarDados()
  }, [])

  if (status === "carregando" && !estado) {
    return (
      <div
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4"
        aria-label="Carregando os dados do banco local"
      >
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon icon={DatabaseIcon} size={18} strokeWidth={1.8} />
          Abrindo o banco local…
        </div>
        <Skeleton className="h-11 w-56" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    )
  }

  if (status === "erro" && !estado) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <HugeiconsIcon icon={Alert02Icon} size={28} strokeWidth={1.6} />
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">
            Não consegui falar com o banco local
          </h2>
          <p className="text-sm text-muted-foreground">
            {erro ??
              "Confira se o Numo está rodando neste computador e tente de novo. Nenhum dado foi apagado."}
          </p>
        </div>
        <Button
          className="h-11 px-5 text-[15px]"
          onClick={() => void carregarDados()}
        >
          Tentar de novo
        </Button>
      </div>
    )
  }

  return (
    <>
      {erro && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <HugeiconsIcon
            icon={Alert02Icon}
            size={18}
            strokeWidth={1.8}
            className="mt-0.5 shrink-0"
          />
          <span>{erro}</span>
        </div>
      )}
      {salvando && (
        <p className="mb-2 text-xs text-muted-foreground" aria-live="polite">
          Salvando no banco local…
        </p>
      )}
      {children}
    </>
  )
}
