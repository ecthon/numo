# Numo

Comandas, caixa, fiado e cadastro de produtos para a cantina — feito
para rodar **neste computador, sem internet**: uma pessoa no caixa,
comandas pelo nome do cliente, pagamento na saída (inclusive dividido,
com troco) ou fiado para acertar depois. Quem compra e paga na hora,
sem abrir comanda, entra pela **Venda rápida** na tela de Comandas:
toca nos itens, escolhe o pagamento e cai direto no Caixa (dá pra
cancelar depois nos movimentos do Caixa, se lançar errado).

Os dados ficam num banco **SQLite local** (`dados/numo.db`), gravado
pelo servidor que roda no próprio PC. Nada vai para a nuvem nesta
fase; o backup automático na nuvem é a próxima etapa.

## Instalar no Windows (computador da cantina)

Você precisa de internet só na instalação. Depois, funciona offline.

1. Instale o **Node.js 24 LTS** em <https://nodejs.org> (o Numo usa o
   SQLite embutido do Node, por isso a versão mínima é a 24).
2. Copie a pasta do projeto para o computador (pendrive ou
   `git clone https://github.com/ecthon/numo.git`).
3. Dê dois cliques em **`iniciar-numo.bat`**. Na primeira vez ele
   instala as dependências, prepara o app (build) e abre o navegador
   em <http://localhost:3000>. Nas próximas, só sobe o servidor e
   abre o navegador — e se já estiver rodando, só abre o navegador.
   Se o código tiver mudado desde a última abertura (por exemplo,
   depois de um `git pull`), ele percebe e prepara a versão nova
   sozinho antes de subir, avisando na janela.
4. Para deixar à mão: clique com o botão direito em
   `iniciar-numo.bat` → **Enviar para → Área de trabalho (criar
   atalho)**. Renomeie o atalho para "Numo" se quiser.

No dia a dia: clique no atalho, use o caixa, e deixe a janela preta
do servidor aberta enquanto usar. Para encerrar, feche essa janela.

> Use sempre o endereço **localhost:3000** (é o que o atalho abre, e
> o mesmo dos testes com `npm run dev`). Para o navegador,
> `127.0.0.1:3000` é outro endereço, com outros dados antigos.
> Os dados antigos que estavam no navegador são migrados para o banco
> automaticamente na primeira abertura. E se a primeira abertura tiver
> sido pelo endereço errado — banco só com os produtos de exemplo,
> sem nenhum uso —, a migração ainda acontece ao abrir pelo
> `localhost:3000`, substituindo só o exemplo. Banco com qualquer
> dado real nunca é sobrescrito pela migração.

## Onde ficam os dados

- Banco: **`dados/numo.db`** dentro da pasta do projeto (dá para mudar
  com a variável de ambiente `NUMO_DB_PATH`).
- Essa pasta **não** vai para o Git (está no `.gitignore`): atualizar o
  código não apaga os dados.

## Backup manual

Em **Configurações** (rodapé do menu):

- **Exportar backup** baixa um arquivo `numo-backup-AAAA-MM-DD.json`
  com todos os dados. Guarde num pendrive de vez em quando.
- **Importar backup** restaura um arquivo desses, substituindo os
  dados atuais (ele pede confirmação antes). Serve para trocar de
  computador: instale o Numo no PC novo, importe o backup e pronto.

## Atualizar sem perder dados

1. Exporte um backup (por segurança).
2. Feche a janela do servidor, se estiver aberta.
3. Atualize o código (`git pull` ou copie a pasta nova por cima,
   **sem apagar a pasta `dados/`**).
4. Abra pelo `iniciar-numo.bat`: ele detecta o código novo, prepara
   a versão atualizada sozinho (instalando dependências novas, se
   houver — isso pode pedir internet uma vez) e abre o navegador.

Plano B, se algo der errado na preparação automática: apague a pasta
`.next` e abra pelo atalho de novo; ele prepara do zero. Ou, na mão:
`npm install`, `npm run build` e depois o atalho.

## Desenvolver

Requer Node.js 24 ou mais novo.

```bash
npm install
npm run dev        # http://localhost:3000, com recarregamento automático
npm run build      # build de produção
npm run start:local  # servidor só neste PC (127.0.0.1:3000); abra localhost:3000
npm run lint
npm run teste:banco  # testes do banco local com arquivo temporário
npm run teste:atalho # testes da detecção de código novo do atalho
```

Para testar sem tocar nos dados reais, aponte o banco para outro
arquivo: `NUMO_DB_PATH=/tmp/numo-teste.db npm run dev`.

Stack: Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui
(Base UI), ícones HugeIcons gratuitos, fonte Inter embutida
(funciona sem internet) e SQLite embutido do Node (`node:sqlite`).
