"use client"

import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  DatabaseExportIcon,
  DatabaseIcon,
  DatabaseImportIcon,
} from "@hugeicons/core-free-icons"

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
import { Cartao } from "@/components/cartao"
import { Button } from "@/components/ui/button"
import { recarregarDados, useDados } from "@/lib/dados-cliente"
import { formatarData } from "@/lib/formatacao"

const ORIGENS: Record<string, string> = {
  migracao: "migrados do navegador",
  seed: "começou com os produtos de exemplo",
  importacao: "restaurados de um backup",
}

/**
 * Configurações: status do banco local e backup manual
 * (exportar/importar o arquivo JSON versionado). O backup automático
 * na nuvem é a Fase 2; este arquivo é a base dele.
 */
export default function Configuracoes() {
  const { estado, meta } = useDados()
  const [arquivoPendente, setArquivoPendente] = React.useState<{
    nome: string
    conteudo: unknown
  } | null>(null)
  const [mensagem, setMensagem] = React.useState<string | null>(null)
  const [erro, setErro] = React.useState<string | null>(null)
  const [importando, setImportando] = React.useState(false)
  const entradaArquivo = React.useRef<HTMLInputElement>(null)

  async function aoEscolherArquivo(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ""
    if (!arquivo) return
    setMensagem(null)
    setErro(null)
    try {
      const conteudo: unknown = JSON.parse(await arquivo.text())
      setArquivoPendente({ nome: arquivo.name, conteudo })
    } catch {
      setErro("Este arquivo não é um backup válido do Numo (JSON ilegível).")
    }
  }

  async function confirmarImportacao() {
    if (!arquivoPendente) return
    setImportando(true)
    setErro(null)
    try {
      const resposta = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(arquivoPendente.conteudo),
      })
      const corpo: unknown = await resposta.json().catch(() => null)
      if (!resposta.ok) {
        const texto =
          typeof corpo === "object" &&
          corpo !== null &&
          "erro" in corpo &&
          typeof (corpo as { erro: unknown }).erro === "string"
            ? (corpo as { erro: string }).erro
            : "Não consegui importar o backup."
        throw new Error(texto)
      }
      setArquivoPendente(null)
      await recarregarDados()
      setMensagem("Backup importado. Os dados do backup já estão valendo.")
    } catch (e) {
      setErro(
        e instanceof Error ? e.message : "Não consegui importar o backup."
      )
    } finally {
      setImportando(false)
    }
  }

  const contagens = estado
    ? [
        `${estado.produtos.length} produtos`,
        `${estado.comandas.length} comandas`,
        `${estado.pagamentosFiado.length} pagamentos de fiado`,
        `${estado.lancamentosCaixa.length} saídas do caixa`,
        `${estado.fundosCaixa.length} fundos de troco`,
        `${estado.ajustesEspecie.length} ajustes de espécie`,
        `${estado.vendasAvulsas.length} vendas avulsas`,
      ].join(" · ")
    : null

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold tracking-tight">Configurações</h2>
        <p className="text-sm text-muted-foreground">
          Onde os dados ficam guardados e o backup manual.
        </p>
      </div>

      <Cartao
        como="section"
        ariaLabel="Banco de dados local"
        className="flex flex-col gap-3"
      >
        <span className="flex items-center gap-2 font-medium">
          <HugeiconsIcon
            icon={DatabaseIcon}
            size={20}
            strokeWidth={1.8}
            className="text-lime-700"
          />
          Banco de dados local
        </span>
        {meta ? (
          <dl className="flex flex-col gap-1 text-sm">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">Arquivo:</dt>
              <dd className="font-mono text-[13px] break-all">{meta.caminho}</dd>
            </div>
            {meta.inicializadoEm && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted-foreground">Em uso desde:</dt>
                <dd>
                  {formatarData(meta.inicializadoEm)}
                  {meta.origem && ORIGENS[meta.origem]
                    ? ` (${ORIGENS[meta.origem]})`
                    : ""}
                </dd>
              </div>
            )}
            {contagens && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted-foreground">Guardado:</dt>
                <dd>{contagens}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        )}
        <p className="text-sm text-muted-foreground">
          Os dados ficam neste computador, sem precisar de internet. Faça
          backup de vez em quando e guarde o arquivo num pendrive.
        </p>
      </Cartao>

      <Cartao
        como="section"
        ariaLabel="Backup manual"
        className="flex flex-col gap-3"
      >
        <span className="font-medium">Backup manual</span>
        <div className="flex flex-wrap gap-3">
          <Button
            nativeButton={false}
            render={<a href="/api/backup" download />}
            className="h-11 px-5 text-[15px] [&_svg]:size-5"
          >
            <HugeiconsIcon icon={DatabaseExportIcon} strokeWidth={1.8} />
            Exportar backup
          </Button>
          <Button
            variant="outline"
            className="h-11 px-5 text-[15px] [&_svg]:size-5"
            onClick={() => entradaArquivo.current?.click()}
          >
            <HugeiconsIcon icon={DatabaseImportIcon} strokeWidth={1.8} />
            Importar backup
          </Button>
          <input
            ref={entradaArquivo}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Escolher arquivo de backup do Numo"
            onChange={aoEscolherArquivo}
          />
        </div>
        {mensagem && (
          <p className="text-sm text-muted-foreground" role="status">
            {mensagem}
          </p>
        )}
        {erro && (
          <p className="text-sm text-destructive" role="alert">
            {erro}
          </p>
        )}
      </Cartao>

      <AlertDialog
        open={arquivoPendente !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setArquivoPendente(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Importar este backup?</AlertDialogTitle>
            <AlertDialogDescription>
              O arquivo {arquivoPendente?.nome} vai{" "}
              <strong>substituir todos os dados atuais</strong> (produtos,
              comandas, fiado, saídas, fundos de troco e ajustes de espécie). Se quiser guardar o estado
              de agora, exporte um backup antes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11 px-5 text-[15px]">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              className="h-11 px-5 text-[15px]"
              disabled={importando}
              onClick={(evento) => {
                evento.preventDefault()
                void confirmarImportacao()
              }}
            >
              {importando ? "Importando…" : "Substituir pelos dados do backup"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
