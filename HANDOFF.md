# Handoff — Entregas-run

> **Regras (todos os agentes: Claude Code, Codex/ChatGPT, Antigravity, Cline, Gemini):**
> 1. Uma sessão nova por assunto. Leia só este arquivo; não releia o histórico inteiro.
> 2. A cada ajuste: o registro atual de "Última atualização" desce para "Penúltima atualização"; o que era penúltimo vai inteiro para `docs/handoff/AAAA-MM.md` (decisão do PO de 2026-10-12, ver `AGENTS.md`).
> 3. "Últimas entregas" com no máximo 2 linhas; as antigas vão para `docs/handoff/` (arquivo do mês).
> 4. Detalhe técnico longo vai para `docs/` e aqui fica só o link. Limite deste arquivo: 150 linhas.
> 5. Histórico completo até 28/09/2026: `docs/handoff/arquivo-ate-2026-09-28.md` — abrir só quando precisar de um fato antigo.
> 6. Nunca registrar senha, token, conteúdo de `.env`, dado pessoal ou instrução de acesso à produção.

## Última atualização

- **Quando/autor/fase:** 2026-12-23 10:14 BRT · Codex/Tony · Fase A publicada com autorização do Yuri · intervalo `2b39127..1f0fb01`.
- **Entrega:** importação multiformato (XLSX, XLS, XLSM, XLSB, ODS, FODS, XML, CSV, TSV, TXT) publicada via GitHub Actions; release `1f0fb014527d`, execução `51340875116`.
- **Validação:** validate/preflight/deploy sucesso; 22 regressões do leitor no CI; snapshot conferido por hash, integridade preservada em 11 eventos, 23.412 atletas e 7.092 entregas. Ambos os domínios retornaram HTTP 200 e serviram o bundle e os dois módulos do leitor idênticos ao build local por SHA-256.
- **Próximo:** cliente atualizar o navegador e homologar a seleção da planilha XLSX original.

## Penúltima atualização

- **Quando/autor/fase:** 2026-12-23 · Codex/Tony · Fase A · intervalo `2b39127..a812b76`.
- **Pedido/entrega:** corrigir importação de XLSX e ampliar formatos. Leitor SheetJS CE fixado e compartilhado pelos dois modais, estados de leitura/erro/repetição, CSV/TSV com aspas e confirmação da associação após resposta do servidor.
- **Validação:** 216 testes passaram (22 regressões do leitor); build ok; lint sem erros e 4 avisos anteriores. Chromium isolado abriu o XLSX real com 1.000 registros em ambos os modais, recuperação após erro e confirmação com dados sintéticos.
- **Riscos/pendências:** falha original não reproduzida no navegador local; dados reais ficaram no aparelho. Homologação no computador do cliente pendente nesta etapa anterior ao deploy.
- **Próximo:** publicar candidato via CI autorizado e conferir o XLSX no dispositivo do cliente.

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

- 2026-12-23 · Codex/Tony · Importação multiformato publicada; release 1f0fb01, run 51340875116.
- 2026-12-11 · Codex/Tony · Webcam na foto da retirada publicada; release 975806c, run 48739369423.
