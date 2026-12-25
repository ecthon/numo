// Verifica se o codigo mudou desde o ultimo build bem-sucedido.
//
// O iniciar-numo.bat chama este script antes de subir o servidor:
//   codigo de saida 0  -> build atual, pode subir direto
//   codigo de saida 10 -> codigo mudou, precisa rodar o build
//   codigo de saida 11 -> dependencias mudaram, precisa npm install + build
//   codigo de saida 1  -> erro ao verificar
//
// Depois de um build bem-sucedido, o .bat chama com --gravar para
// registrar a impressao digital do codigo que foi compilado. Se o
// build falhar, o carimbo nao e atualizado e a proxima abertura
// tenta de novo. Sem carimbo (primeira vez ou instalacao antiga,
// de antes desta verificacao existir), pede build uma vez.
//
// Nao depende de git nem de nenhuma biblioteca: so Node.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

// Pastas cujo conteudo entra no build.
const PASTAS_CODIGO = ["app", "components", "lib", "hooks", "public", "scripts"];

// Arquivos da raiz que afetam o build (alem dos .env*, tratados a parte).
const ARQUIVOS_CODIGO = [
  "package.json",
  "package-lock.json",
  "next.config.ts",
  "next.config.js",
  "next.config.mjs",
  "tsconfig.json",
  "postcss.config.mjs",
  "postcss.config.js",
  "tailwind.config.ts",
  "tailwind.config.js",
  "components.json",
];

// Arquivos que, mudando, pedem npm install antes do build.
const ARQUIVOS_DEPENDENCIAS = ["package.json", "package-lock.json"];

function listarArquivos(raiz, pasta) {
  const caminho = join(raiz, pasta);
  if (!existsSync(caminho)) return [];
  const encontrados = [];
  for (const entrada of readdirSync(caminho, { withFileTypes: true })) {
    const completo = join(caminho, entrada.name);
    if (entrada.isDirectory()) {
      encontrados.push(...listarArquivos(raiz, join(pasta, entrada.name)));
    } else if (entrada.isFile()) {
      encontrados.push(completo);
    }
  }
  return encontrados;
}

function arquivosDoBuild(raiz) {
  const arquivos = [];
  for (const pasta of PASTAS_CODIGO) {
    arquivos.push(...listarArquivos(raiz, pasta));
  }
  for (const nome of ARQUIVOS_CODIGO) {
    const caminho = join(raiz, nome);
    if (existsSync(caminho) && statSync(caminho).isFile()) arquivos.push(caminho);
  }
  // .env, .env.local etc. afetam o build; so o hash entra no carimbo,
  // nunca o conteudo.
  for (const entrada of readdirSync(raiz, { withFileTypes: true })) {
    if (entrada.isFile() && entrada.name.startsWith(".env")) {
      arquivos.push(join(raiz, entrada.name));
    }
  }
  return arquivos.sort();
}

function impressaoDigital(raiz, arquivos) {
  const hash = createHash("sha256");
  for (const arquivo of arquivos) {
    const relativo = relative(raiz, arquivo).split(sep).join("/");
    hash.update(relativo);
    hash.update("\0");
    hash.update(readFileSync(arquivo));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function caminhoCarimbo(raiz) {
  // Dentro de .next/: some junto com o build e ja esta no .gitignore.
  return join(raiz, ".next", "numo-build.json");
}

function lerCarimbo(raiz) {
  try {
    const dados = JSON.parse(readFileSync(caminhoCarimbo(raiz), "utf8"));
    if (
      dados &&
      dados.versao === 1 &&
      typeof dados.codigo === "string" &&
      typeof dados.dependencias === "string"
    ) {
      return dados;
    }
  } catch {
    // Sem carimbo ou carimbo ilegivel: trata como "nunca verificado".
  }
  return null;
}

function impressoesAtuais(raiz) {
  return {
    codigo: impressaoDigital(raiz, arquivosDoBuild(raiz)),
    dependencias: impressaoDigital(
      raiz,
      ARQUIVOS_DEPENDENCIAS.map((nome) => join(raiz, nome)).filter((caminho) =>
        existsSync(caminho),
      ),
    ),
  };
}

function verificar(raiz) {
  const atuais = impressoesAtuais(raiz);
  const carimbo = lerCarimbo(raiz);
  const buildExiste = existsSync(join(raiz, ".next", "BUILD_ID"));

  if (!buildExiste || !carimbo) return 10;
  if (carimbo.codigo === atuais.codigo) return 0;
  if (carimbo.dependencias !== atuais.dependencias) return 11;
  return 10;
}

function gravar(raiz) {
  const atuais = impressoesAtuais(raiz);
  mkdirSync(join(raiz, ".next"), { recursive: true });
  writeFileSync(
    caminhoCarimbo(raiz),
    JSON.stringify(
      { versao: 1, ...atuais, gravadoEm: new Date().toISOString() },
      null,
      2,
    ) + "\n",
  );
}

const argumentos = process.argv.slice(2);
const indiceRaiz = argumentos.indexOf("--raiz");
const raiz =
  indiceRaiz >= 0 && argumentos[indiceRaiz + 1]
    ? argumentos[indiceRaiz + 1]
    : process.cwd();

try {
  if (argumentos.includes("--gravar")) {
    gravar(raiz);
    process.exit(0);
  }
  process.exit(verificar(raiz));
} catch (erro) {
  console.error(`Nao consegui verificar o build: ${erro.message}`);
  process.exit(1);
}
