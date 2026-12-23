import { Suspense } from "react"

import { ComandaDetalhe } from "@/components/comanda-detalhe"

export const instant = false

async function Conteudo({ params }: PageProps<"/comandas/[id]">) {
  const { id } = await params
  return <ComandaDetalhe id={id} />
}

export default function ComandaPage(props: PageProps<"/comandas/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
          <p className="text-sm text-muted-foreground">Carregando comanda…</p>
        </div>
      }
    >
      <Conteudo {...props} />
    </Suspense>
  )
}
