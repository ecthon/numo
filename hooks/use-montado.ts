"use client"

import * as React from "react"

function assinarNada() {
  return () => {}
}

/**
 * false no servidor e na primeira pintura, true depois de montar no
 * aparelho. Serve para não mostrar estado errado (ex.: "não encontrada")
 * antes de ler o localStorage, e para leituras que só fazem sentido
 * no cliente, como a data de hoje.
 */
export function useMontado(): boolean {
  return React.useSyncExternalStore(
    assinarNada,
    () => true,
    () => false
  )
}
