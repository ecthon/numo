import { HugeiconsIcon } from "@hugeicons/react"
import { Add01Icon, ReceiptTextIcon } from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
        <HugeiconsIcon icon={ReceiptTextIcon} size={28} strokeWidth={1.6} />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium">Nenhuma comanda aberta</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Quando um cliente pedir, a comanda dele aparece aqui, pelo nome.
        </p>
      </div>
      <Button disabled className="h-11 px-5 text-[15px] [&_svg]:size-5">
        <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
        Nova comanda
      </Button>
      <p className="text-xs text-muted-foreground">
        A abertura de comandas chega na próxima etapa.
      </p>
    </div>
  )
}
