# Handoff — Entregas-run

> **Regras (todos os agentes: Claude Code, Codex/ChatGPT, Antigravity, Cline, Gemini):**
> 1. Uma sessão nova por assunto. Leia só este arquivo; não releia o histórico inteiro.
> 2. A cada ajuste: o registro atual de "Última atualização" desce para "Penúltima atualização"; o que era penúltimo vai inteiro para `docs/handoff/AAAA-MM.md` (decisão do PO de 2026-10-12, ver `AGENTS.md`).
> 3. "Últimas entregas" com no máximo 2 linhas; as antigas vão para `docs/handoff/` (arquivo do mês).
> 4. Detalhe técnico longo vai para `docs/` e aqui fica só o link. Limite deste arquivo: 150 linhas.
> 5. Histórico completo até 28/09/2026: `docs/handoff/arquivo-ate-2026-09-28.md` — abrir só quando precisar de um fato antigo.
> 6. Nunca registrar senha, token, conteúdo de `.env`, dado pessoal ou instrução de acesso à produção.

## Última atualização

- **Quando/autor/fase:** 2026-12-11 · Codex/Tony · Fase A · intervalo `c3fc4db..ab2b325`.
- **Pedido/entrega:** ícone de Retirado por abre webcam no computador e mantém captura nativa móvel; arquivo é ação explícita e upload exige Salvar. Alterações no diálogo, no vínculo evento/atleta e no encoder da foto.
- **Validação:** 194 testes passaram, lint sem erros e com 4 avisos anteriores, build ok. Chromium com webcam simulada: captura, refazer, salvar, Escape, acesso negado, seletor móvel emulado e descarte após cancelamento/troca de ficha.
- **Riscos/pendências:** homologação com webcam e celular físicos pendente. Produção segue na versão anterior.
- **Próximo:** homologar o ícone junto a Retirado por em computador com webcam e conferir o fluxo nativo em celular.

## Penúltima atualização

- **Quando/autor/fase:** 2026-11-04 22:24 BRT · Codex/Tony e subagentes Codex · Fase A entregue para homologação; intervalo `5ef586d..HEAD`, produto `c1e29a2` publicado com autorização do Yuri.
- **Pedido/arquivos:** adicionar opções dentro das listas, salvar no banco e publicar; frontend/backend, catálogo Appwrite privado, extras do atleta, provisionador e deploy. Relatório: `docs/opcoes-cadastro-global-2026-11-04.md`.
- **Validação:** client 90/90, server 102/102, lint 0 erros/4 avisos anteriores e build ok; UI desktop/mobile375. CI/run `41948089271` validate/preflight/deploy sucesso; snapshot/hash e schema --check antes do switch.
- **Produção:** release `c1e29a2e4270` saudável; 3 eventos, 17.666 atletas e 2.113 entregas preservados; health HTTP200 nos dois domínios, banco habilitado, sem erro de disco; catálogo sem login401; bundle novo confirmado.
- **Riscos/continuidade:** Safari/iPhone físico e homologação do PO pendentes; AI Memory indisponível nas ferramentas, sincronização pendente localmente. Rollback conserva volume e schema aditivo, sem restore automático.
- **Próximo:** Yuri abrir lista no novo atleta/edição → último item Adicionar opção → salvar → reabrir e conferir em outro evento da organização.

## Estado atual (verificado em 2026-09-28)

- **Produção:** `https://app.entregasrun.com.br` e `https://entregasrunning.com.br` (VPS, Docker `entregas-run-web`, porta local 3050). Deploy = push na `main` → GitHub Actions (`.github/workflows/deploy.yml`): validação, snapshot com hash, healthcheck e rollback automáticos. O Yuri autorizou push na `main` ao fim de cada ajuste validado.
- **Admin principal:** `agneraraujo@hotmail.com` (definido por `ADMIN_EMAIL` no `.env` da VPS; não pode ser removido/desativado). Trocar: workflow manual `set-admin-email.yml`.
- **Jev:** desligado (sem gancho em `.claude/settings.json` e `.agents/hooks.json`). Código mantido em `scripts/jev-*` e instalador `D:\Projetos\Clientes\INSTALAR-JEV-AQUI.ps1` para reativar se surgir uso que desvie trabalho do modelo caro.
- **Medição de tokens:** gancho `Stop` do Claude Code grava tokens por resposta em `.metrics/jev-claude-usage.jsonl` (local, não gasta tokens).
- **Fotos da retirada:** `data/fotos-retirada/` na VPS, fora do backup de deploy, apagadas 7 dias após a corrida.
- **Testes no CI:** client `node --test` (utils, inclui integridade de CSS) e server `node --test` (admin, sync, snapshot, fotos).

## Pendências abertas

- Yuri: apagar o usuário Felipe (`pacetime@entregas.com`) pela tela; confirmar login do Agner em produção.
- Backups em `/opt/entregas-run/backups` sem rotação (crescem a cada deploy) — tarefa separada criada, exige confirmação do PO.
- Fallback de senha de admin hardcoded em `server/server.js` (`ADMIN_PASSWORD`) — tarefa separada aberta em 28/09; conferir se foi concluída.
- AI Memory fora do ar em 2026-10-20 (ECONNREFUSED): sincronizar o registro da emergência médica quando voltar.
- Emergência médica: definir retenção (LGPD) de dados de saúde e ocorrências; rotação de backups agora também protege dado de saúde.
- Homologação no iPhone real: câmera/foto da retirada, zoom afastado em Eventos/Usuários, teclado com a barra inferior.

## Últimas entregas (mais recente primeiro; arquivo em `docs/handoff/`)

- 2026-12-11 · Codex/Tony · Webcam na foto da retirada validada em navegador local; marco ab2b325.
- 2026-11-04 · Codex/Tony · Opções dentro da lista e no Appwrite publicadas; release c1e29a2, run 41948089271.
