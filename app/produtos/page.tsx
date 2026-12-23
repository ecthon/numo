"use client"

import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  Delete02Icon,
  PackageIcon,
  PencilEdit02Icon,
  Search01Icon,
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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  CATEGORIAS,
  assinarProdutos,
  campoParaCentavos,
  formatarPreco,
  interpretarProdutos,
  lerProdutosBruto,
  lerProdutosServidor,
  novoId,
  precoParaCampo,
  salvarProdutos,
  semearSePreciso,
  type Categoria,
  type Produto,
} from "@/lib/produtos"
import { cn } from "@/lib/utils"

type FiltroCategoria = Categoria | "Todas"

interface Formulario {
  nome: string
  preco: string
  categoria: Categoria
  ativo: boolean
}

const FORMULARIO_VAZIO: Formulario = {
  nome: "",
  preco: "",
  categoria: "Refeição",
  ativo: true,
}

function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
}

export default function ProdutosPage() {
  const bruto = React.useSyncExternalStore(
    assinarProdutos,
    lerProdutosBruto,
    lerProdutosServidor
  )
  const produtos = React.useMemo(() => interpretarProdutos(bruto), [bruto])

  // Primeira abertura: grava os itens de exemplo uma única vez.
  React.useEffect(() => {
    semearSePreciso()
  }, [])

  const [busca, setBusca] = React.useState("")
  const [filtro, setFiltro] = React.useState<FiltroCategoria>("Todas")

  const [formAberto, setFormAberto] = React.useState(false)
  const [editando, setEditando] = React.useState<Produto | null>(null)
  const [form, setForm] = React.useState<Formulario>(FORMULARIO_VAZIO)
  const [erros, setErros] = React.useState<{ nome?: string; preco?: string }>(
    {}
  )

  const [paraExcluir, setParaExcluir] = React.useState<Produto | null>(null)

  const visiveis = React.useMemo(() => {
    const termo = semAcento(busca.trim())
    return produtos
      .filter((p) => filtro === "Todas" || p.categoria === filtro)
      .filter((p) => !termo || semAcento(p.nome).includes(termo))
      .sort((a, b) => {
        const porCategoria =
          CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria)
        return porCategoria !== 0
          ? porCategoria
          : a.nome.localeCompare(b.nome, "pt-BR")
      })
  }, [produtos, busca, filtro])

  const ativos = produtos.filter((p) => p.ativo).length

  function abrirNovo() {
    setEditando(null)
    setForm(FORMULARIO_VAZIO)
    setErros({})
    setFormAberto(true)
  }

  function abrirEdicao(produto: Produto) {
    setEditando(produto)
    setForm({
      nome: produto.nome,
      preco: precoParaCampo(produto.precoCentavos),
      categoria: produto.categoria,
      ativo: produto.ativo,
    })
    setErros({})
    setFormAberto(true)
  }

  function salvar(evento: React.FormEvent) {
    evento.preventDefault()
    const nome = form.nome.trim()
    const precoCentavos = campoParaCentavos(form.preco)

    const novosErros: typeof erros = {}
    if (!nome) novosErros.nome = "Dê um nome ao produto."
    if (precoCentavos === null || precoCentavos <= 0) {
      novosErros.preco = "Informe um preço maior que zero, ex.: 6,50."
    }
    setErros(novosErros)
    if (novosErros.nome || novosErros.preco || precoCentavos === null) return

    if (editando) {
      salvarProdutos(
        produtos.map((p) =>
          p.id === editando.id
            ? { ...p, nome, precoCentavos, categoria: form.categoria, ativo: form.ativo }
            : p
        )
      )
    } else {
      salvarProdutos([
        ...produtos,
        {
          id: novoId(),
          nome,
          precoCentavos,
          categoria: form.categoria,
          ativo: form.ativo,
        },
      ])
    }
    setFormAberto(false)
  }

  function alternarAtivo(produto: Produto, ativo: boolean) {
    salvarProdutos(
      produtos.map((p) => (p.id === produto.id ? { ...p, ativo } : p))
    )
  }

  function excluir() {
    if (!paraExcluir) return
    salvarProdutos(produtos.filter((p) => p.id !== paraExcluir.id))
    setParaExcluir(null)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">Produtos</h2>
          <p className="text-sm text-muted-foreground">
            {produtos.length === 0
              ? "Nenhum produto cadastrado ainda."
              : `${produtos.length} ${produtos.length === 1 ? "produto" : "produtos"} · ${ativos} ${ativos === 1 ? "ativo" : "ativos"}`}
          </p>
        </div>
        <Button onClick={abrirNovo} className="h-11 px-5 text-[15px] [&_svg]:size-5">
          <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
          Novo produto
        </Button>
      </div>

      <div className="relative">
        <HugeiconsIcon
          icon={Search01Icon}
          size={20}
          strokeWidth={1.8}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pelo nome…"
          aria-label="Buscar produto pelo nome"
          className="h-11 pl-10 text-base"
        />
      </div>

      <div
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
        role="group"
        aria-label="Filtrar por categoria"
      >
        {(["Todas", ...CATEGORIAS] as FiltroCategoria[]).map((categoria) => (
          <Button
            key={categoria}
            type="button"
            variant={filtro === categoria ? "default" : "secondary"}
            onClick={() => setFiltro(categoria)}
            aria-pressed={filtro === categoria}
            className="h-11 shrink-0 rounded-full px-4 text-[15px]"
          >
            {categoria}
          </Button>
        ))}
      </div>

      {produtos.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
            <HugeiconsIcon icon={PackageIcon} size={28} strokeWidth={1.6} />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-medium">Nenhum produto por aqui</h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              Cadastre o que a cantina vende — almoço, bebidas, doces — para
              montar as comandas depois.
            </p>
          </div>
          <Button onClick={abrirNovo} className="h-11 px-5 text-[15px] [&_svg]:size-5">
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
            Cadastrar o primeiro
          </Button>
        </div>
      ) : visiveis.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
            <HugeiconsIcon icon={Search01Icon} size={28} strokeWidth={1.6} />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-medium">Nada encontrado</h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              Nenhum produto bate com essa busca ou categoria.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              setBusca("")
              setFiltro("Todas")
            }}
            className="h-11 px-5 text-[15px]"
          >
            Limpar busca e filtro
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {visiveis.map((produto) => (
            <li
              key={produto.id}
              className={cn(
                "flex items-center gap-3 rounded-xl bg-muted/50 px-4 py-3",
                !produto.ativo && "opacity-60"
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-[15px] font-medium">
                  {produto.nome}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary">{produto.categoria}</Badge>
                  {!produto.ativo && <Badge variant="outline">Inativo</Badge>}
                </span>
              </div>

              <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                {formatarPreco(produto.precoCentavos)}
              </span>

              <Switch
                checked={produto.ativo}
                onCheckedChange={(ativo) => alternarAtivo(produto, ativo)}
                aria-label={
                  produto.ativo
                    ? `Desativar ${produto.nome}`
                    : `Ativar ${produto.nome}`
                }
                className="shrink-0"
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => abrirEdicao(produto)}
                aria-label={`Editar ${produto.nome}`}
                className="size-11 shrink-0 [&_svg]:size-5"
              >
                <HugeiconsIcon icon={PencilEdit02Icon} strokeWidth={1.8} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setParaExcluir(produto)}
                aria-label={`Excluir ${produto.nome}`}
                className="size-11 shrink-0 text-destructive hover:text-destructive [&_svg]:size-5"
              >
                <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.8} />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        Os produtos ficam salvos neste aparelho por enquanto.
      </p>

      <Dialog open={formAberto} onOpenChange={setFormAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editando ? "Editar produto" : "Novo produto"}
            </DialogTitle>
            <DialogDescription>
              {editando
                ? "Ajuste nome, preço ou categoria e salve."
                : "Preencha nome, preço e categoria."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="produto-nome">Nome</Label>
              <Input
                id="produto-nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="Ex.: Almoço"
                aria-invalid={!!erros.nome}
                className="h-11 text-base"
                autoComplete="off"
              />
              {erros.nome && (
                <p className="text-sm text-destructive">{erros.nome}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="produto-preco">Preço (R$)</Label>
                <Input
                  id="produto-preco"
                  value={form.preco}
                  onChange={(e) => setForm({ ...form, preco: e.target.value })}
                  placeholder="18,00"
                  inputMode="decimal"
                  aria-invalid={!!erros.preco}
                  className="h-11 text-base"
                  autoComplete="off"
                />
                {erros.preco && (
                  <p className="text-sm text-destructive">{erros.preco}</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="produto-categoria">Categoria</Label>
                <Select
                  value={form.categoria}
                  onValueChange={(valor) =>
                    valor &&
                    setForm({ ...form, categoria: valor as Categoria })
                  }
                >
                  <SelectTrigger
                    id="produto-categoria"
                    className="h-11 w-full text-base data-[size=default]:h-11"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS.map((categoria) => (
                      <SelectItem
                        key={categoria}
                        value={categoria}
                        className="min-h-11 text-[15px]"
                      >
                        {categoria}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
              <div className="flex flex-col">
                <Label htmlFor="produto-ativo">Produto ativo</Label>
                <span className="text-xs text-muted-foreground">
                  Inativo sai das opções de venda, sem apagar o cadastro.
                </span>
              </div>
              <Switch
                id="produto-ativo"
                checked={form.ativo}
                onCheckedChange={(ativo) => setForm({ ...form, ativo })}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setFormAberto(false)}
                className="h-11 px-5 text-[15px]"
              >
                Cancelar
              </Button>
              <Button type="submit" className="h-11 px-5 text-[15px]">
                {editando ? "Salvar alterações" : "Cadastrar produto"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={paraExcluir !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setParaExcluir(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              {paraExcluir
                ? `“${paraExcluir.nome}” sai do cadastro de vez. Se ele só não está à venda agora, prefira desativar.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-11 px-5 text-[15px]">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={excluir}
              className="h-11 px-5 text-[15px]"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
