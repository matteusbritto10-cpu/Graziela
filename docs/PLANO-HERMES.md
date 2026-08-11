# Plano — Hermes: agente conversacional no Telegram

Documento de arquitetura e execução para o segundo agente do ecossistema
Dra. Graziela Brito. Complementa a **Sol** (painel web de copy-paste para
WhatsApp) sem substituí-la.

Status: proposta. Nada abaixo foi implementado ainda.

---

## 1. Ponto de partida (o que existe hoje)

| Peça | Onde | O que faz |
|---|---|---|
| **Sol** | `page.js` + `route.js`, deploy Vercel | Painel web. Atendente cola a mensagem do lead, Sol gera a resposta, atendente copia e cola no WhatsApp. |
| `SYSTEM_PROMPT` | `route.js:3` | Persona, funil, objeções e regras de compliance CFO — tudo em texto, sem validação em código. |
| Infra | Vercel (edge runtime) | Stateless. Sem banco, sem histórico persistido, sem agendamento. |

**Limites estruturais da Sol** (não são defeitos — são o escopo dela):

1. **Humano no meio do circuito.** Nada acontece sem alguém abrir o painel.
2. **Sem memória.** Cada aba é uma conversa nova; o lead que voltou depois de
   três dias é um estranho.
3. **Sem ações.** Ela redige texto. Não consulta agenda, não marca, não cria
   tarefa, não avisa ninguém.
4. **Compliance só no prompt.** As regras "nunca prometer resultado",
   "nunca passar preço" dependem do modelo obedecer. Não há filtro de saída.
5. **Serverless puro.** Sem processo longo, não dá para agendar follow-up
   ("volta a falar com esse lead em 48h").

O Hermes existe para atacar exatamente esses cinco pontos.

### 1.1 Dois problemas a corrigir antes de qualquer coisa

**(a) Este repositório não builda como está.** O Next.js App Router exige:

```
app/layout.js
app/page.js
app/api/chat/route.js
```

Os três arquivos estão na **raiz** do repositório. O `secretaria-graziela.zip`
contém a estrutura correta — o upload foi feito com os arquivos achatados.
Enquanto isso não for corrigido, o deploy do Vercel a partir deste repo falha
ou serve uma página vazia. (Se hoje há algo no ar, está vindo de outro repo ou
de um deploy anterior.)

**(b) Modelo desatualizado.** `route.js:85` usa `claude-sonnet-4-20250514`.
O atual é `claude-sonnet-5` — mais barato por token e melhor em instruction
following, que é exatamente o que um prompt de compliance longo exige.

---

## 2. Decisão de escopo: onde o Hermes realmente rende

Vale dizer isto antes do desenho técnico, porque muda o valor do projeto.

**O funil da clínica é WhatsApp.** O lead vem de Instagram/indicação e cai no
(48) 99140-9585. Ninguém vai instalar Telegram para falar com uma dentista em
Garopaba. Um bot de Telegram voltado ao *lead* teria tráfego perto de zero.

Onde o Telegram é excelente: **como console da equipe**. A Dra. e a atendente
já têm o celular na mão o dia inteiro. Um bot de Telegram vira:

- painel de leads sem abrir navegador ("quantos leads pendentes?");
- redação de resposta sob demanda (o que a Sol faz, só que no bolso);
- alertas ativos ("lead X parou de responder há 48h, quer que eu retome?");
- agenda ("o que tenho sexta?") e agendamento por conversa;
- fila de aprovação: o Hermes redige, a atendente aprova com um toque,
  a mensagem sai.

**Recomendação:** construir o Hermes primeiro como **agente interno (equipe)**.
O mesmo núcleo depois atende o lead direto — mas no **WhatsApp**, via Evolution
API ou WhatsApp Cloud API rodando na VPS. O Telegram é o canal de comando; o
WhatsApp é o canal de atendimento. A arquitetura abaixo separa "núcleo" de
"canal" justamente para que essa segunda fase seja plugar um adaptador, não
reescrever.

---

## 3. Arquitetura alvo

```
                     ┌──────────────────────────────┐
   Telegram ────────►│  adapters/telegram           │
                     │  (webhook, teclados, ack)    │
   WhatsApp ────────►│  adapters/whatsapp  [fase 2] │
                     └──────────────┬───────────────┘
   Painel Sol ──────►  adapters/http (Vercel)       │
                                    │
                     ┌──────────────▼───────────────┐
                     │        hermes-core           │
                     │  persona · llm · tools       │
                     │  memory · guardrails         │
                     └──────────────┬───────────────┘
                                    │
        ┌──────────────┬────────────┼────────────┬──────────────┐
        ▼              ▼            ▼            ▼              ▼
   Supabase      Google Cal      Todoist     Telegram      Anthropic
   (estado)      (agenda)       (tarefas)    (alertas)      (LLM)
```

Regra de ouro: **o núcleo não sabe em que canal está**. Ele recebe
`{contactId, texto, canal}` e devolve `{mensagens[], ações[]}`. Isso é o que
permite Sol e Hermes compartilharem persona e compliance sem duplicar prompt.

### Estrutura de diretórios proposta

```
Graziela/
├── app/                          # painel Sol (Next.js, Vercel) — CORRIGIR
│   ├── layout.js
│   ├── page.js
│   └── api/
│       ├── chat/route.js         # passa a chamar packages/core
│       └── conversas/route.js    # [novo] lê conversas do Telegram
├── packages/
│   └── core/                     # hermes-core — compartilhado
│       ├── persona/
│       │   ├── clinica.js        # fatos: endereço, horários, serviços
│       │   ├── compliance.js     # regras CFO (fonte única)
│       │   ├── sol.js            # persona copy-paste
│       │   └── hermes.js         # persona operador/atendimento
│       ├── llm/
│       │   ├── index.js          # interface: complete({system, messages, tools})
│       │   ├── anthropic.js      # provider padrão
│       │   └── openai-compat.js  # slot p/ outros providers
│       ├── tools/                # definições de tool-use + handlers
│       ├── memory/               # leitura/escrita Supabase
│       └── guardrails/           # filtro de saída (ver §6)
├── services/
│   └── hermes/                   # serviço long-running (VPS)
│       ├── src/index.js          # bot grammY + servidor webhook
│       ├── src/handlers/         # comandos, callbacks, mensagens
│       ├── src/jobs/             # follow-ups, digest diário
│       ├── Dockerfile
│       └── docker-compose.yml
├── supabase/migrations/
├── docs/PLANO-HERMES.md
└── .github/workflows/deploy-hermes.yml
```

Monorepo simples com npm workspaces. Sem Turborepo/Nx — o projeto não tem
tamanho para isso.

---

## 4. Fases de execução

### Fase 0 — Destravar (½ dia)

- [ ] Mover `layout.js`, `page.js`, `route.js` para `app/`, `app/`,
      `app/api/chat/` respectivamente. Remover o `.zip` do repo.
- [ ] Atualizar modelo para `claude-sonnet-5` em `route.js`.
- [ ] Confirmar qual repositório é o que o Vercel realmente publica
      (existem `dragraziela`, `Atendimento-odontologico-Graziela-`,
      `sorriso-natural-studio` na conta — decidir qual é canônico e
      arquivar os outros, ou este projeto vira três verdades divergentes).
- [ ] Inventário da VPS: provedor, IP, SO, o que já roda, portas abertas,
      se há Docker e proxy reverso (Caddy/nginx/Traefik).
- [ ] Definir o modelo de acesso para deploy (§9).

### Fase 1 — Extrair o núcleo (1 dia)

- [ ] Criar `packages/core`, mover o `SYSTEM_PROMPT` para módulos: fatos da
      clínica separados das regras de compliance separados da persona.
      Hoje é um bloco de 60 linhas; separado, a Sol e o Hermes reaproveitam
      compliance e fatos e só trocam a persona.
- [ ] Camada `llm/` com interface única. O provider é escolhido por env
      (`LLM_PROVIDER=anthropic`). Trocar de modelo/provider vira uma variável,
      não um refactor.
- [ ] `route.js` da Sol passa a consumir o core. **Nenhuma mudança visível no
      painel** — é refactor puro, e é o teste de que o core está certo.

### Fase 2 — Estado no Supabase (1 dia)

Conector Supabase já está ativo na conta. Tabelas mínimas:

```sql
contacts      id, canal, canal_user_id, nome, telefone, criado_em
conversations id, contact_id, canal, estagio, ultima_msg_em, modo   -- modo: 'auto' | 'humano'
messages      id, conversation_id, papel, conteudo, tokens_in, tokens_out, criado_em
leads         id, contact_id, interesse, objecao_principal, estagio, valor_estimado
appointments  id, contact_id, inicio, fim, status, gcal_event_id
events        id, tipo, payload_json, criado_em                     -- trilha de auditoria
```

- [ ] Migrations versionadas em `supabase/migrations/`.
- [ ] RLS ligado em tudo; o serviço usa `service_role` **apenas no servidor**.
- [ ] Retenção: `messages` com política de expurgo (ver §8 — LGPD).
- [ ] `estagio` segue o funil já definido no prompt: `acolhido` →
      `dor_descoberta` → `convidado` → `agendado` → `confirmado` → `perdido`.

### Fase 3 — Bot de Telegram (2 dias)

Biblioteca: **grammY** (Node, TypeScript-friendly, middleware limpo, melhor
manutenção que Telegraf hoje).

- [ ] Bot criado no @BotFather. **Dois tokens**: `hermes_dev_bot` e
      `hermes_bot`. Nunca testar no bot de produção.
- [ ] Webhook em `POST /telegram/<caminho-secreto>`, validando o header
      `X-Telegram-Bot-Api-Secret-Token`. Sem isso, qualquer um que descubra a
      URL injeta updates.
- [ ] **Ack em menos de 1s**: responder 200 imediatamente e processar em
      background. O Telegram reenvia updates não confirmados e você vira
      vítima de loop.
- [ ] Dedupe por `update_id` (a retentativa do Telegram é real).
- [ ] `sendChatAction('typing')` durante a geração — sem isso o silêncio de
      3–5s parece travamento.
- [ ] Chunking de mensagens em 4096 caracteres.
- [ ] Allowlist de `chat_id` enquanto o bot for interno. Quem não está na
      lista recebe uma mensagem neutra e é registrado em `events`.

Comandos:

| Comando | Efeito |
|---|---|
| `/start` | Apresentação + menu |
| `/leads` | Leads pendentes por estágio |
| `/agenda` | Próximos horários (Google Calendar) |
| `/responder` | Cola a mensagem do lead → Hermes redige → botão "Copiar" |
| `/assumir` | Põe a conversa em modo humano (Hermes cala) |
| `/auto` | Devolve a conversa ao Hermes |
| `/reset` | Limpa o contexto da conversa atual |

Teclados inline para o fluxo de aprovação: `[✅ Aprovar] [✏️ Ajustar] [🗑 Descartar]`.

### Fase 4 — Ferramentas (tool use) (2 dias)

O Hermes deixa de só escrever e passa a agir. Tools expostas ao modelo:

| Tool | Integração | Observação |
|---|---|---|
| `consultar_agenda(data)` | Google Calendar | Conector já ativo |
| `agendar(contato, inicio)` | Google Calendar | Cria evento + grava em `appointments` |
| `salvar_lead(dados)` | Supabase | Estágio, interesse, objeção |
| `criar_tarefa(texto, prazo)` | Todoist | Follow-up para a equipe |
| `avisar_humano(motivo)` | Telegram | Mensagem para o chat da Dra./atendente |
| `buscar_conhecimento(query)` | estático | Ver nota abaixo |

Nota sobre RAG: **não construir busca vetorial agora.** A base de conhecimento
atual (serviços, objeções, diferenciais) cabe folgadamente no prompt de sistema
com prompt caching. pgvector só se passar de ~50 páginas de material.

Regra dura: `agendar` **nunca** é executada sem confirmação humana na primeira
versão. O modelo propõe, a equipe aprova pelo teclado inline. Escrever na
agenda da clínica sem revisão é o tipo de erro caro e visível.

### Fase 5 — Guardrails de compliance (1 dia) — **crítica**

Hoje as regras CFO são uma seção do prompt. Um bot que fala sozinho com
paciente precisa de validação em código. Filtro de saída, antes de qualquer
mensagem sair:

- [ ] **Lista de termos proibidos**: `promoção`, `desconto`, `milagre`,
      `resultado garantido`, `resultados iguais`, `simulação digital`.
      Match → regenera com feedback explícito; segunda falha → escala a humano.
- [ ] **Detector de preço**: qualquer padrão monetário que não seja
      exatamente a avaliação de R$ 50 é bloqueado.
- [ ] **Detector de promessa**: "garanto", "com certeza vai ficar",
      "100%", "sem dúvida o resultado".
- [ ] **Escopo**: menções a implante complexo, ortodontia, odontopediatria
      ou emergência → resposta padrão de encaminhamento, sem improviso.
- [ ] Toda intervenção do guardrail vira registro em `events`. Sem log, não há
      como auditar nem melhorar o prompt.

Gatilhos automáticos de escalada para humano:

1. Lead menciona dor aguda, urgência ou sangramento;
2. Lead insiste em preço após duas recusas educadas;
3. Reclamação, ameaça, menção a processo ou órgão de classe;
4. Guardrail disparou duas vezes na mesma conversa;
5. Lead pede explicitamente falar com pessoa.

Ao escalar: conversa vira `modo='humano'`, Hermes silencia, alerta sai no
Telegram com o histórico resumido.

### Fase 6 — Follow-ups automáticos (1 dia)

É o que exige processo longo — e a razão principal de o Hermes morar na VPS.

- [ ] Job (node-cron ou pg_cron no Supabase) varrendo `conversations` paradas.
- [ ] Cadência: 24h → 72h → 7 dias. Depois disso, encerra e marca `perdido`.
      Três toques e para. Insistir além disso queima a marca.
- [ ] Opt-out respeitado e persistido; "não quero mais" encerra para sempre.
- [ ] Janela de envio 9h–19h, dias úteis. Nunca fim de semana ou madrugada.
- [ ] Primeira versão: follow-up é **rascunhado** e vai para aprovação da
      equipe no Telegram, não disparado direto. Automatizar o envio só depois
      de ~50 aprovações sem correção.

### Fase 7 — Integração de volta ao painel Sol (1 dia)

Fecha o "integrado a tudo isto":

- [ ] Aba **Conversas** no painel: lista as conversas do Telegram/WhatsApp
      lidas do Supabase, com estágio e última mensagem.
- [ ] Botão **Assumir** — mesma ação do `/assumir`, agora no navegador.
- [ ] Aba **Leads**: funil com contagem por estágio.
- [ ] O painel deixa de ser um gerador de texto isolado e vira o CRM leve
      da clínica.

### Fase 8 — Observabilidade (½ dia)

- [ ] Log estruturado (JSON) com `conversation_id` em toda linha.
- [ ] Custo por conversa: gravar `tokens_in`/`tokens_out` em `messages` e
      somar. Sem isso não dá para responder "quanto custa cada lead".
- [ ] Healthcheck `GET /health` + monitor externo (UptimeRobot serve).
- [ ] Alerta no Telegram para: erro de LLM, webhook caído, guardrail
      disparando acima do normal.

---

## 5. Onde cada peça roda

| Componente | Host | Por quê |
|---|---|---|
| Painel Sol | Vercel | Já está lá, funciona, é estático + uma rota |
| Hermes (bot + jobs) | **VPS** | Processo longo, cron, sem cold start, webhook estável |
| Estado | Supabase | Gerenciado, conector já ativo, RLS pronto |
| WhatsApp (fase 2) | **VPS** | Evolution API precisa de sessão persistente — impossível em serverless |

A VPS não é preferência estética: follow-up agendado e sessão de WhatsApp são
tecnicamente inviáveis em função serverless.

Stack na VPS: Docker Compose (`hermes` + `caddy`), Caddy cuidando do TLS
automático, o serviço escutando só em `127.0.0.1`.

---

## 6. Segredos

Nenhum segredo entra no repositório. Sequer em `.env.example` com valor real.

| Variável | Onde vive |
|---|---|
| `ANTHROPIC_API_KEY` | Vercel env + `/opt/hermes/.env` na VPS |
| `TELEGRAM_BOT_TOKEN` | VPS apenas |
| `TELEGRAM_WEBHOOK_SECRET` | VPS apenas |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | VPS apenas — **nunca** no cliente |
| `GOOGLE_*` (OAuth agenda) | VPS apenas |
| Chaves de deploy | GitHub Secrets |

Chave de rotação: se um token de bot vazar, o @BotFather revoga e emite outro
em segundos — mas o `SERVICE_ROLE_KEY` do Supabase dá acesso irrestrito ao
banco, contornando RLS. Ele é o segredo mais perigoso do conjunto.

---

## 7. Deploy

Duas opções, em ordem de preferência:

**A) GitHub Actions → SSH (recomendado).** Workflow em
`.github/workflows/deploy-hermes.yml`, disparado em push na `main` sob
`services/hermes/**`. Faz `docker compose pull && up -d` via SSH.
Chave de deploy dedicada, sem senha, com acesso restrito ao diretório do
projeto. Cada deploy fica registrado e é reversível.

**B) Script manual.** `scripts/deploy.sh` que você roda na VPS. Mais simples,
sem CI, sem histórico. Serve para começar.

Em ambos os casos: **eu não tenho e não preciso ter SSH na VPS.** Eu escrevo o
código, o workflow e o compose; a máquina se atualiza sozinha (A) ou você roda
um comando (B). Isso também é o desenho mais seguro — nenhuma credencial de
produção passa por uma sessão de agente.

---

## 8. Riscos e o que fazer sobre eles

| Risco | Gravidade | Mitigação |
|---|---|---|
| Bot fala algo que viola o CFO | **Alta** | Guardrails da Fase 5 + auditoria em `events` + piloto interno antes de expor a leads |
| LGPD — dado de saúde é dado sensível | **Alta** | Consentimento no `/start`; retenção definida e expurgo automático; nada de diagnóstico por chat |
| Bot marca horário errado na agenda | Média | Nenhuma escrita em agenda sem aprovação humana na v1 |
| Custo de LLM sem controle | Média | Tokens por conversa em `messages` + teto diário com alerta |
| Telegram não é onde os leads estão | Média | Por isso a v1 é interna; o canal de lead é o WhatsApp (fase 2) |
| Loop de webhook / mensagens duplicadas | Média | Dedupe por `update_id`, ack rápido, rate limit por chat |
| Três repos divergentes do mesmo projeto | Média | Consolidar na Fase 0 |
| Persona inconsistente entre Sol e Hermes | Baixa | Fonte única em `packages/core/persona` |

---

## 9. Cronograma

| Fase | Esforço | Depende de |
|---|---|---|
| 0 — Destravar | ½ dia | Dados da VPS |
| 1 — Núcleo | 1 dia | Fase 0 |
| 2 — Supabase | 1 dia | Fase 1 |
| 3 — Telegram | 2 dias | Fases 1–2 + token do BotFather |
| 4 — Ferramentas | 2 dias | Fase 3 + OAuth do Google Calendar |
| 5 — Guardrails | 1 dia | Fase 1 |
| 6 — Follow-ups | 1 dia | Fases 2–3 |
| 7 — Painel | 1 dia | Fase 2 |
| 8 — Observabilidade | ½ dia | Fase 3 |

**Total: ~10 dias de trabalho efetivo.** Um MVP utilizável (Fases 0–3 +
Fase 5) sai em **4–5 dias** — bot interno no Telegram, com memória e
compliance validado em código.

Sugestão de corte se quiser resultado rápido: Fases 0, 1, 3, 5. Isso já entrega
um Hermes que a equipe usa no celular todo dia. Ferramentas e follow-up entram
depois, sobre base sólida.

---

## 10. Decisões pendentes

1. **"Hermes" é o nome do agente ou o modelo Hermes (Nous Research) como LLM?**
   Este plano assume **nome do agente**, rodando em Claude — coerente com
   "Sol" e com o repo "Arcanjo". A camada `llm/` da Fase 1 deixa a troca de
   provider como variável de ambiente, então se a intenção era o modelo, o
   plano não muda de forma: muda um adaptador.
2. **VPS**: provedor, IP, SO, o que já roda nela, e qual opção de deploy (§7).
3. **Bot interno ou aberto a leads?** Este plano recomenda interno primeiro.
4. **Qual repositório é o canônico** entre `Graziela`, `dragraziela`,
   `Atendimento-odontologico-Graziela-` e `sorriso-natural-studio`.
