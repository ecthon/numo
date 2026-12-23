import { formatarPreco } from "./formatacao"
import type { RelatorioComandasDia } from "./relatorio-comandas"

/**
 * Geração do PDF das comandas do dia, 100% local e sem dependência:
 * um gerador mínimo de PDF (A4, Helvetica embutida do formato,
 * codificação WinAnsi para os acentos do português) em vez de uma
 * biblioteca — o app roda sem internet no PC da cantina e o
 * relatório é uma tabela simples, então nada de CDN, fonte externa
 * ou pacote novo no build. O texto sai extraível (sem compressão),
 * o que também facilita conferir o arquivo em teste.
 */

const LARGURA_PAGINA = 595 // A4 em pontos
const ALTURA_PAGINA = 842
const MARGEM = 48
const DIREITA = LARGURA_PAGINA - MARGEM

const COL_HORARIO = MARGEM
const COL_NOME = MARGEM + 62
const LARGURA_NOME = 228
const COL_STATUS = COL_NOME + LARGURA_NOME + 12
const LARGURA_STATUS = 104

const TOPO_TITULO = ALTURA_PAGINA - 64
const TOPO_TABELA = ALTURA_PAGINA - 128
const ALTURA_LINHA = 19
const BASE_MINIMA = MARGEM + 28

/** Caracteres fora do Latin-1 que aparecem em pt-BR, para WinAnsi. */
const PARA_WINANSI: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  "„": 0x84,
  "…": 0x85,
  "†": 0x86,
  "‡": 0x87,
  "ˆ": 0x88,
  "‰": 0x89,
  "Š": 0x8a,
  "‹": 0x8b,
  "Œ": 0x8c,
  "Ž": 0x8e,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  "˜": 0x98,
  "™": 0x99,
  "š": 0x9a,
  "›": 0x9b,
  "œ": 0x9c,
  "ž": 0x9e,
  "Ÿ": 0x9f,
  "−": 0x2d,
}

/** Texto em bytes WinAnsi; o que não couber vira "?". */
function bytesWinAnsi(texto: string): number[] {
  const bytes: number[] = []
  for (const caractere of texto) {
    const codigo = caractere.codePointAt(0) ?? 0x3f
    if (codigo >= 0x20 && codigo <= 0xff && codigo !== 0x7f) {
      bytes.push(codigo)
    } else if (PARA_WINANSI[caractere] !== undefined) {
      bytes.push(PARA_WINANSI[caractere])
    } else {
      bytes.push(0x3f)
    }
  }
  return bytes
}

/** String literal de PDF, escapada, a partir dos bytes WinAnsi. */
function textoPdf(texto: string): string {
  let saida = ""
  for (const byte of bytesWinAnsi(texto)) {
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      saida += `\\${String.fromCharCode(byte)}`
    } else if (byte < 0x20 || byte > 0x7e) {
      saida += `\\${byte.toString(8).padStart(3, "0")}`
    } else {
      saida += String.fromCharCode(byte)
    }
  }
  return `(${saida})`
}

/**
 * Larguras da Helvetica (unidades de 1000) para os caracteres que
 * importam no alinhamento; acentuados usam a largura da letra base.
 */
const LARGURAS: Record<string, number> = {
  " ": 278, "!": 278, '"': 355, "#": 556, $: 556, "%": 889, "&": 667,
  "'": 222, "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
  ".": 278, "/": 278, ":": 278, ";": 278, "<": 584, "=": 584, ">": 584,
  "?": 556, "@": 1015, "[": 278, "\\": 278, "]": 278, "^": 469, _: 556,
  "`": 222, "{": 334, "|": 260, "}": 334, "~": 584, "–": 556, "—": 1000,
  "•": 350, "…": 1000, "€": 556,
}
const LARGURA_DIGITO = 556
const LARGURAS_LETRAS: Record<string, number> = {
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556,
  i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556,
  q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500,
  y: 500, z: 500,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722,
  I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667,
  Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667,
  Y: 667, Z: 611,
}

function larguraTexto(texto: string, tamanho: number): number {
  let unidades = 0
  for (const caractere of texto) {
    const base = caractere
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
    if (caractere >= "0" && caractere <= "9") unidades += LARGURA_DIGITO
    else if (LARGURAS_LETRAS[base] !== undefined)
      unidades += LARGURAS_LETRAS[base]
    else unidades += LARGURAS[caractere] ?? 556
  }
  return (unidades / 1000) * tamanho
}

/** Corta com reticências para caber na largura da coluna. */
function truncar(texto: string, larguraMaxima: number, tamanho: number) {
  if (larguraTexto(texto, tamanho) <= larguraMaxima) return texto
  let cortado = texto
  while (
    cortado.length > 0 &&
    larguraTexto(`${cortado}…`, tamanho) > larguraMaxima
  ) {
    cortado = cortado.slice(0, -1)
  }
  return `${cortado.trimEnd()}…`
}

type Fonte = "normal" | "negrito"

function desenharTexto(
  partes: string[],
  texto: string,
  x: number,
  y: number,
  tamanho: number,
  fonte: Fonte = "normal",
  cinza = 0
) {
  partes.push(
    `BT /${fonte === "negrito" ? "F2" : "F1"} ${tamanho} Tf ${cinza} g ` +
      `1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm ${textoPdf(texto)} Tj ET`
  )
}

function desenharTextoDireita(
  partes: string[],
  texto: string,
  xDireita: number,
  y: number,
  tamanho: number,
  fonte: Fonte = "normal",
  cinza = 0
) {
  desenharTexto(
    partes,
    texto,
    xDireita - larguraTexto(texto, tamanho),
    y,
    tamanho,
    fonte,
    cinza
  )
}

function linhaHorizontal(
  partes: string[],
  y: number,
  cinza: number,
  espessura = 0.7
) {
  partes.push(
    `${cinza} G ${espessura} w ${MARGEM} ${y.toFixed(1)} m ` +
      `${DIREITA} ${y.toFixed(1)} l S`
  )
}

function cabecalhoTabela(partes: string[], y: number): number {
  desenharTexto(partes, "Horário", COL_HORARIO, y, 10, "negrito", 0.35)
  desenharTexto(partes, "Nome", COL_NOME, y, 10, "negrito", 0.35)
  desenharTexto(partes, "Status", COL_STATUS, y, 10, "negrito", 0.35)
  desenharTextoDireita(partes, "Valor da conta", DIREITA, y, 10, "negrito", 0.35)
  linhaHorizontal(partes, y - 6, 0.75)
  return y - 6 - ALTURA_LINHA + 5
}

/**
 * Monta as páginas (listas de operadores de desenho) do relatório:
 * título e data só na primeira, cabeçalho da tabela repetido a cada
 * página, resumo no fim (nova página se não couber).
 */
function montarPaginas(relatorio: RelatorioComandasDia): string[][] {
  const paginas: string[][] = []
  let partes: string[] = []
  paginas.push(partes)

  desenharTexto(partes, "Numo — Comandas do dia", MARGEM, TOPO_TITULO, 19, "negrito")
  desenharTexto(partes, relatorio.diaExtenso, MARGEM, TOPO_TITULO - 24, 11.5, "normal", 0.35)

  let y = cabecalhoTabela(partes, TOPO_TABELA)

  if (relatorio.linhas.length === 0) {
    desenharTexto(
      partes,
      "Nenhuma comanda aberta neste dia.",
      MARGEM,
      y - 6,
      11.5,
      "normal",
      0.35
    )
    y -= ALTURA_LINHA + 12
  }

  relatorio.linhas.forEach((linha, indice) => {
    if (y < BASE_MINIMA) {
      partes = []
      paginas.push(partes)
      y = cabecalhoTabela(partes, ALTURA_PAGINA - 64)
    }
    if (indice % 2 === 1) {
      partes.push(
        `0.96 g ${MARGEM - 6} ${(y - 5).toFixed(1)} ` +
          `${DIREITA - MARGEM + 12} ${ALTURA_LINHA} re f`
      )
    }
    const cinza = linha.status === "cancelada" ? 0.5 : 0
    desenharTexto(partes, linha.horarioAbertura, COL_HORARIO, y, 11, "normal", cinza)
    desenharTexto(
      partes,
      truncar(linha.cliente, LARGURA_NOME, 11),
      COL_NOME,
      y,
      11,
      "normal",
      cinza
    )
    desenharTexto(
      partes,
      truncar(linha.statusRotulo, LARGURA_STATUS, 11),
      COL_STATUS,
      y,
      11,
      "normal",
      cinza
    )
    desenharTextoDireita(
      partes,
      formatarPreco(linha.valorCentavos),
      DIREITA,
      y,
      11,
      "normal",
      cinza
    )
    y -= ALTURA_LINHA
  })

  // Resumo: subtotais por status, total das válidas em destaque e
  // canceladas à parte. Se não couber no resto da página, vai inteiro
  // para a próxima.
  const alturaResumo =
    18 + relatorio.subtotais.length * 17 + 30 + 20
  if (y - alturaResumo < BASE_MINIMA) {
    partes = []
    paginas.push(partes)
    y = ALTURA_PAGINA - 64
  }
  y -= 10
  linhaHorizontal(partes, y, 0.4, 1)
  y -= 22
  for (const subtotal of relatorio.subtotais) {
    const rotulo = `${subtotal.rotulo} · ${subtotal.quantidade} ${
      subtotal.quantidade === 1 ? "comanda" : "comandas"
    }`
    desenharTexto(partes, rotulo, COL_NOME, y, 11, "normal", 0.25)
    desenharTextoDireita(
      partes,
      formatarPreco(subtotal.totalCentavos),
      DIREITA,
      y,
      11,
      "normal",
      0.25
    )
    y -= 17
  }
  y -= 6
  desenharTexto(
    partes,
    `Total das comandas válidas · ${relatorio.quantidadeValidas} ${
      relatorio.quantidadeValidas === 1 ? "comanda" : "comandas"
    }`,
    COL_NOME,
    y,
    13,
    "negrito"
  )
  desenharTextoDireita(
    partes,
    formatarPreco(relatorio.totalValidasCentavos),
    DIREITA,
    y,
    13,
    "negrito"
  )
  y -= 20
  if (relatorio.canceladasQuantidade > 0) {
    desenharTexto(
      partes,
      `Canceladas à parte (fora do total) · ${relatorio.canceladasQuantidade} ${
        relatorio.canceladasQuantidade === 1 ? "comanda" : "comandas"
      }`,
      COL_NOME,
      y,
      11,
      "normal",
      0.45
    )
    desenharTextoDireita(
      partes,
      formatarPreco(relatorio.canceladasTotalCentavos),
      DIREITA,
      y,
      11,
      "normal",
      0.45
    )
  }

  // Rodapé com número da página, agora que o total é conhecido.
  paginas.forEach((pagina, indice) => {
    desenharTextoDireita(
      pagina,
      `Página ${indice + 1} de ${paginas.length}`,
      DIREITA,
      MARGEM - 14,
      9,
      "normal",
      0.5
    )
  })

  return paginas
}

/** Bytes do PDF do relatório, prontos para baixar. */
export function gerarPdfComandasDoDia(
  relatorio: RelatorioComandasDia
): Uint8Array {
  const paginas = montarPaginas(relatorio)

  // Objetos: 1 catálogo, 2 páginas, 3/4 fontes, depois página+conteúdo.
  const objetos: string[] = []
  const idsPaginas = paginas.map((_, indice) => 5 + indice * 2)
  objetos[1] = "<< /Type /Catalog /Pages 2 0 R >>"
  objetos[2] =
    `<< /Type /Pages /Kids [${idsPaginas.map((id) => `${id} 0 R`).join(" ")}] ` +
    `/Count ${paginas.length} >>`
  objetos[3] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
  objetos[4] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
  paginas.forEach((pagina, indice) => {
    const idPagina = idsPaginas[indice]
    const conteudo = pagina.join("\n")
    objetos[idPagina] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGURA_PAGINA} ${ALTURA_PAGINA}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idPagina + 1} 0 R >>`
    objetos[idPagina + 1] =
      `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`
  })

  let pdf = "%PDF-1.4\n"
  const deslocamentos: number[] = []
  const totalObjetos = 4 + paginas.length * 2
  for (let id = 1; id <= totalObjetos; id += 1) {
    deslocamentos[id] = pdf.length
    pdf += `${id} 0 obj\n${objetos[id]}\nendobj\n`
  }
  const inicioXref = pdf.length
  pdf += `xref\n0 ${totalObjetos + 1}\n0000000000 65535 f \n`
  for (let id = 1; id <= totalObjetos; id += 1) {
    pdf += `${String(deslocamentos[id]).padStart(10, "0")} 00000 n \n`
  }
  pdf +=
    `trailer\n<< /Size ${totalObjetos + 1} /Root 1 0 R >>\n` +
    `startxref\n${inicioXref}\n%%EOF\n`

  // Todo o conteúdo já está em ASCII (texto escapado em octal), então
  // charCode é o byte.
  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i)
  return bytes
}
