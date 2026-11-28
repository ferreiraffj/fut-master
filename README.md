# Fut Master

Aplicativo de súmulas de futsal, fut7 e futebol de campo. A central pública mostra as versões publicadas pela organização. O painel permite preparar a escalação, registrar lances e revisar os resultados.

## Experimentar no computador

Com Node.js 22 ou superior, execute `npm ci` e `npm run demo`. Abra o endereço local exibido no terminal. A demonstração contém quatro jogos ilustrativos e um painel administrativo local. Ela usa PostgreSQL em memória e reinicia os dados ao encerrar o processo. Use uma instalação sem URL de Supabase configurada para a demonstração.

Para testar o fluxo, entre em **Acessar painel**, escolha **Nova partida**, informe as equipes e salve. Em **Escalações**, adicione os atletas. Registre os eventos em **Lances** e as cobranças em **Pênaltis**. Use **Conferência** para indicar a situação e publicar. Abra a súmula pelo painel ou pela central e copie o link. O controle do campeonato segue no Copa Fácil.

## Conectar ao Supabase e à Vercel

1. Execute `supabase/001_mvp.sql` uma vez em um banco Supabase novo. A migração cria registros privados, histórico de revisões, políticas de bloqueio de acesso direto e a função transacional usada pelo servidor.
2. Copie `.env.example` para `.env.local` e informe a URL, a chave pública e a chave de serviço do projeto. A chave de serviço é exclusiva do servidor.
3. Em Supabase Auth, habilite Google com o client ID e o segredo OAuth. No provedor Google, registre a URL de callback indicada pelo Supabase. No Supabase, configure a URL do site e permita o retorno para `/painel` nas origens local e de produção.
4. Rode `npm run dev`. Entre com Google e abra o painel para criar seu registro de visitante. Para conceder a primeira permissão administrativa, confirme o ID do usuário em Auth e execute no SQL Editor:

   ```sql
   update public.staff set role = 'admin' where id = '<UUID confirmado do administrador>';
   ```

5. No painel, atribua funções às demais contas após o primeiro acesso. Associe o operador a uma partida. O operador pode editar o rascunho das partidas atribuídas. A publicação e a alteração de permissões cabem aos administradores.
6. Na Vercel, importe este projeto com o preset Next.js e configure as três variáveis para o ambiente correspondente. O comando de build é `npm run build`. Use bancos separados para prévia e produção caso ambos sejam configurados.

Detalhes do cadastro de origens, callback e escopos no Google estão no [guia do Supabase Auth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

## Verificação

`npm test` verifica a apuração de eventos e a migração em PostgreSQL local, incluindo concorrência por versão, repetição da gravação, privacidade e publicação. `npm run build` compila o aplicativo. O protótipo aprovado está preservado em `index.html`.
