// Testes da deteccao de codigo novo do iniciar-numo.bat
// (scripts/verificar-build.mjs), numa pasta temporaria.
//
// Codigos de saida esperados: 0 = atualizado, 10 = precisa build,
// 11 = precisa npm install + build.

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "scripts",
  "verificar-build.mjs",
);

let passaram = 0;
function conferir(nome, obtido, esperado) {
  if (obtido !== esperado) {
    console.error(`FALHOU: ${nome} (esperado ${esperado}, obtido ${obtido})`);
    process.exitCode = 1;
    return;
  }
  passaram += 1;
  console.log(`ok: ${nome}`);
}

const raiz = mkdtempSync(join(tmpdir(), "numo-verificar-build-"));
try {
  const escrever = (relativo, conteudo) => {
    const caminho = join(raiz, relativo);
    mkdirSync(dirname(caminho), { recursive: true });
    writeFileSync(caminho, conteudo);
  };
  const verificar = (...extras) =>
    spawnSync(process.execPath, [script, "--raiz", raiz, ...extras]).status;

  escrever("app/page.tsx", "export default function Page() { return null }\n");
  escrever("package.json", '{"name":"numo"}\n');
  escrever("package-lock.json", '{"lockfileVersion":3}\n');
  escrever("README.md", "# Numo\n");
  escrever("dados/numo.db", "banco de mentira");
  escrever(".next/BUILD_ID", "build-antigo");

  // Instalacao antiga, sem carimbo: rebuilda uma vez.
  conferir("sem carimbo pede build", verificar(), 10);

  // Build bem-sucedido grava o carimbo; depois esta atualizado.
  conferir("gravar carimbo", verificar("--gravar"), 0);
  conferir("carimbo igual nao pede build", verificar(), 0);

  // Arquivo irrelevante nao dispara build.
  escrever("README.md", "# Numo atualizado\n");
  escrever("dados/numo.db", "banco mudou");
  conferir("README e dados nao pedem build", verificar(), 0);

  // Codigo novo (o caso do git pull) pede build.
  escrever("app/page.tsx", "export default function Page() { return 1 }\n");
  conferir("codigo alterado pede build", verificar(), 10);
  conferir("gravar apos rebuild", verificar("--gravar"), 0);
  conferir("atualizado apos rebuild", verificar(), 0);

  // Dependencia nova pede install + build.
  escrever("package-lock.json", '{"lockfileVersion":3,"mudou":true}\n');
  conferir("lockfile alterado pede install + build", verificar(), 11);
  conferir("gravar apos install e build", verificar("--gravar"), 0);
  conferir("atualizado apos install e build", verificar(), 0);

  // Sem build compilado, pede build mesmo com carimbo igual.
  rmSync(join(raiz, ".next", "BUILD_ID"));
  conferir("sem BUILD_ID pede build", verificar(), 10);
} finally {
  rmSync(raiz, { recursive: true, force: true });
}

if (!process.exitCode) {
  console.log(`\n${passaram} testes da deteccao de build passaram.`);
}
