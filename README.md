# Fut Master

Aplicativo de súmulas de futsal, fut7 e futebol de campo. A central pública mostra as versões publicadas pela organização. O painel permite preparar a escalação, registrar lances e revisar os resultados.

## Experimentar no computador

Com Node.js 22 ou superior, execute `npm ci` e `npm run demo`. Abra o endereço local exibido no terminal. A demonstração contém quatro jogos ilustrativos e um painel administrativo local. Ela usa PostgreSQL em memória e reinicia os dados ao encerrar o processo. Use uma instalação sem URL de Supabase configurada para a demonstração.

Para testar o fluxo, entre em **Acessar painel**, escolha **Nova partida**, informe as equipes e salve. Em **Escalações**, adicione os atletas. Registre os eventos em **Lances** e as cobranças em **Pênaltis**. Use **Conferência** para indicar a situação e publicar. Abra a súmula pelo painel ou pela central e copie o link. O controle do campeonato segue no Copa Fácil.

## Conectar ao Supabase e à Vercel

1. Em um banco Supabase novo, execute `supabase/001_mvp.sql` e depois `supabase/002_sheet_retention.sql`, uma vez cada. Se o banco já usa a primeira migração, aplique somente a segunda. As migrações criam os registros privados, o histórico de revisões, os controles de acesso e o arquivo de súmulas.
2. Copie `.env.example` para `.env.local` e informe a URL, a chave pública e a chave de serviço do projeto. A chave de serviço é exclusiva do servidor.
3. Em Supabase Auth, habilite Google com o client ID e o segredo OAuth. No provedor Google, registre a URL de callback indicada pelo Supabase. No Supabase, configure a URL do site e permita o retorno para `/painel` nas origens local e de produção.
4. Rode `npm run dev`. Entre com Google e abra o painel para criar seu registro de visitante. Para conceder a primeira permissão administrativa, confirme o ID do usuário em Auth e execute no SQL Editor:

   ```sql
   update public.staff set role = 'admin' where id = '<UUID confirmado do administrador>';
   ```

5. No painel, atribua funções às demais contas após o primeiro acesso. Associe o operador a uma partida. O operador pode editar o rascunho das partidas atribuídas. A publicação e a alteração de permissões cabem aos administradores.
6. Na Vercel, importe este projeto com o preset Next.js e configure as três variáveis para o ambiente correspondente. O comando de build é `npm run build`. Use bancos separados para prévia e produção caso ambos sejam configurados.

Detalhes do cadastro de origens, callback e escopos no Google estão no [guia do Supabase Auth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

## Retenção e recuperação de súmulas

**Retirar da publicação** esconde o link imediatamente, mas mantém o rascunho no painel. **Arquivar por prazo** remove a súmula da central e do painel e guarda seu conteúdo em um arquivo privado. São operações independentes.

O prazo padrão é **180 dias desde a última atualização**, incluindo correções ou retiradas. Só são elegíveis súmulas encerradas ou em W.O., cujo cronômetro não esteja rodando e sem uma versão pública ainda em andamento. A migração não agenda a execução nem arquiva nada por conta própria. Para ativar, habilite o [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart) e agende, no SQL Editor:

```sql
select cron.schedule(
  'fut-master-retencao',
  '0 5 * * *',
  'select public.archive_expired_sheets(180, 100);'
);
```

O primeiro argumento da função define o prazo em dias; o segundo, o máximo de partidas por execução. A função retorna quantas partidas arquivou. Para mudar o prazo, atualize o comando do job; para desativá-lo, execute `select cron.unschedule('fut-master-retencao');`.

O arquivo agrupa as projeções históricas em JSONB e remove a cópia pública ativa duplicada. O PostgreSQL aplica [compressão TOAST](https://www.postgresql.org/docs/current/storage-toast.html) aos valores grandes quando há ganho, sem a expansão do Base64. A redução depende dos dados; o arquivamento não apaga dados pessoais, não substitui backups e não implica diminuição imediata do arquivo físico do banco.

Para localizar e recuperar uma partida, use o SQL Editor com acesso administrativo ao banco:

```sql
select s.id, s.slug, a.draft->>'date' as data_partida,
       a.draft->>'a' as equipe_a, a.draft->>'b' as equipe_b, s.archived_at
from public.sheets s
join public.sheet_archive a on a.sheet_id = s.id
order by s.archived_at desc;

select public.restore_sheet('<UUID da partida>');
```

A recuperação devolve o rascunho e as projeções históricas sem republicar nada automaticamente. A organização pode conferir e publicar pelo painel; a publicação reutiliza o endereço original.

## Verificação

`npm test` verifica a apuração de eventos e a migração em PostgreSQL local, incluindo concorrência por versão, repetição da gravação, privacidade e publicação. `npm run build` compila o aplicativo. O protótipo aprovado está preservado em `index.html`.
