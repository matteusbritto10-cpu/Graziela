# Secretária IA · Dra. Graziela Brito

Assistente de atendimento para qualificação de leads e conversão no WhatsApp.

## Deploy em 3 passos

### 1. Subir no GitHub

Crie um repositório no GitHub e faça upload de todos os arquivos desta pasta.

### 2. Conectar ao Vercel

1. Acesse [vercel.com](https://vercel.com) e faça login
2. Clique em **"Add New Project"**
3. Selecione o repositório criado no GitHub
4. Clique em **"Deploy"** — o Vercel detecta Next.js automaticamente

### 3. Configurar a chave da API (obrigatório)

No painel do projeto no Vercel:

1. Vá em **Settings → Environment Variables**
2. Adicione:
   - **Name:** `ANTHROPIC_API_KEY`
   - **Value:** sua chave da API Anthropic (começa com `sk-ant-...`)
   - **Environments:** Production, Preview, Development
3. Clique em **Save**
4. Vá em **Deployments → Redeploy** para aplicar

### Onde obter a chave da API

Acesse [console.anthropic.com](https://console.anthropic.com) → API Keys → Create Key

---

## Como usar

A URL gerada pelo Vercel (ex: `secretaria-graziela.vercel.app`) pode ser:
- Aberta no celular como um site normal
- Salva na tela inicial do iPhone/Android como atalho
- Compartilhada com qualquer pessoa que fará o atendimento

**Fluxo de uso:**
1. Lead manda mensagem no WhatsApp
2. Abrir a Sol, preencher o contexto (opcional) e colar a mensagem do lead
3. Sol gera a resposta ideal
4. Clicar em **"Copiar"** e colar no WhatsApp

---

## Estrutura do projeto

```
secretaria-graziela/
├── app/
│   ├── layout.js          # Layout base (fontes, metadados)
│   ├── page.js            # Interface principal da Sol
│   └── api/
│       └── chat/
│           └── route.js   # API endpoint → Anthropic
├── next.config.js
├── vercel.json
├── package.json
└── README.md
```

---

## Atualizar o sistema de atendimento

Para alterar o comportamento da Sol (adicionar novos procedimentos, mudar tom, etc.), edite o `SYSTEM_PROMPT` no arquivo `app/api/chat/route.js` e faça um novo commit — o Vercel republica automaticamente.

---

Dra. Graziela Brito · CRO-SC 25315 · Garopaba/SC
