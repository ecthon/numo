"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface ConfirmacaoExclusaoProps {
  aberto: boolean
  titulo: string
  descricao: string
  onCancelar: () => void
  onConfirmar: () => void
  /** Texto do botão destrutivo; padrão "Excluir". */
  rotuloConfirmar?: string
}

export function ConfirmacaoExclusao({
  aberto,
  titulo,
  descricao,
  onCancelar,
  onConfirmar,
  rotuloConfirmar = "Excluir",
}: ConfirmacaoExclusaoProps) {
  return (
    <AlertDialog
      open={aberto}
      onOpenChange={(aberto) => {
        if (!aberto) onCancelar()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className="h-11 px-5 text-[15px]">
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={onConfirmar}
            className="h-11 px-5 text-[15px]"
          >
            {rotuloConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
