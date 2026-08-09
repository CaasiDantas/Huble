# Recuperando o banco (projeto Supabase deletado)

O projeto `tkcfqwttfhiscxepgfzq` foi **deletado** pelo Supabase (não só pausado —
o DNS não resolve mais). Projetos free são pausados após ~1 semana de
inatividade e removidos depois de ~90 dias. **Os dados antigos não são
recuperáveis**; o que dá pra recuperar é a estrutura, que foi remontada a partir
do código em `supabase/migrations/0001_schema.sql`.

## Passo a passo

### 1. Criar o projeto novo

Em https://supabase.com/dashboard → **New project**. Anote a senha do banco.
Região: `South America (São Paulo)`.

### 2. Rodar o schema

Dashboard → **SQL Editor** → **New query** → cole o conteúdo inteiro de
`supabase/migrations/0001_schema.sql` → **Run**.

Isso cria: 10 tabelas, RLS, os triggers de slug/email da empresa, o realtime de
`agendamentos` e os dois buckets de storage (`logos` e `fotos_clientes`).

### 3. Apontar o front pro projeto novo

Em **Project Settings → API**, copie a *Project URL* e a *anon public key*,
e substitua as duas primeiras linhas de `src/lib/supabase.js`.

### 4. Deploy das Edge Functions

```bash
npx supabase login
npx supabase link --project-ref <ref-do-projeto-novo>
npx supabase functions deploy resend-email
npx supabase functions deploy webhook-whatsapp
```

### 5. Configurar os secrets do email

Conta grátis em https://resend.com (3.000 emails/mês, 100/dia).
Em **Project Settings → Edge Functions → Secrets**:

| Secret           | Valor                                                  |
| ---------------- | ------------------------------------------------------ |
| `RESEND_API_KEY` | `re_...` (Resend → API Keys)                           |
| `APP_URL`        | `https://seu-app.vercel.app` (sem barra no fim)        |
| `FROM_EMAIL`     | `HUBLE <nao-responda@seudominio.com>`                  |

Sem domínio verificado no Resend, use `FROM_EMAIL = HUBLE <onboarding@resend.dev>`
— só envia para o email dono da conta Resend, serve pra testar. Para enviar a
clientes de verdade é preciso verificar um domínio (gratuito, só configurar DNS).

### 6. Auth

**Authentication → Providers → Email**: para testar rápido, desligue
*Confirm email*. Em produção, deixe ligado e configure **URL Configuration →
Site URL** com a URL do app.

### 7. Testar

1. Criar conta em `/criar-conta` → deve aparecer uma linha em `empresas` com
   `slug` e `email` preenchidos automaticamente.
2. Cadastrar um serviço e gerar horários.
3. Abrir `/agendar/<slug>` numa aba anônima e agendar → o badge de pendentes no
   dashboard deve acender em tempo real e o email deve chegar.

## Para o banco não cair de novo

O plano free pausa por inatividade — qualquer requisição conta. Um cron
semanal (GitHub Actions, cron-job.org) batendo em
`https://<ref>.supabase.co/rest/v1/` com o header `apikey` já evita a pausa.

## Diferenças conhecidas em relação ao banco antigo

O schema foi deduzido do uso no código, então alguns detalhes são escolhas
minhas, documentadas em comentários no SQL:

- `agendamentos.data_hora` é `timestamp` **sem** fuso — de propósito. Com
  `timestamptz` todos os horários deslocam 3h.
- `anamneses.data_nascimento` e `ultima_visita` são `text`, porque o formulário
  envia `""` quando vazio e `""` não é um `date` válido.
- `horarios` não tem unique em `(empresa_id, data, hora)`: a geração de grade
  semanal insere em lote e um conflito derrubaria o lote inteiro.
- As policies de `horarios` e `agendamentos` permitem escrita anônima, porque a
  página pública de agendamento escreve direto do navegador (marca o horário
  como ocupado, cria e cancela agendamento). É o que o código atual exige.
  Passar essas operações para uma Edge Function seria o caminho para fechar
  isso depois.
