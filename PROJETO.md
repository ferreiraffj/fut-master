# Fut Master — especificação do projeto

**Situação:** MVP e protótipo visual aprovados para desenvolvimento. A interface segue a referência de placares esportivos, com ícones de contorno, botões inspirados no iOS e arredondamento sutil.

## Objetivo

Permitir que a mesa registre uma partida de futsal, fut7 ou futebol de campo, confira o resultado com a arbitragem e compartilhe a súmula por um link que qualquer equipe possa abrir no celular. A primeira versão cobre esse percurso completo. A organização das fases, a classificação e o controle do campeonato continuam no Copa Fácil, com lançamento manual do resultado pelo organizador.

A visão de longo prazo é acompanhar o campeonato desde a inscrição das equipes até a atualização dos resultados a partir das súmulas, além de apoiar amistosos e rachões. O fluxo de inscrição indicado como referência é o da [Copinha 13 Loucos](https://copinha-13-loucos.vercel.app/).

## Requisitos funcionais

| ID | Capacidade | Comportamento esperado no MVP |
| --- | --- | --- |
| RF01 | Entrar e consultar | O visitante abre o hub e os links públicos sem criar conta. Quem opera o sistema entra com Google. O administrador concede acesso à edição das partidas sob responsabilidade de cada operador. |
| RF02 | Preparar a partida | Informar modalidade, equipes, data local, horário, quadra ou campo e oficiais. Para jogos de campeonato, registrar também competição, número do jogo e fase ou grupo como referências para a mesa. |
| RF03 | Relacionar participantes | Montar a lista de cada equipe com nome, camisa, condição de titular, reserva ou fora da partida e indicações de goleiro e capitão. Registrar responsáveis, ano de nascimento e controles de categoria quando aplicáveis. Conservar a escalação daquele jogo mesmo que o elenco mude depois. |
| RF04 | Preencher a súmula | Salvar e retomar o rascunho. Registrar cada ocorrência com período, tempo de jogo, equipe, tipo, atleta quando aplicável e observação. Permitir corrigir um lançamento e recalcular seus efeitos. |
| RF05 | Apurar o resultado | Derivar dos eventos o placar parcial, os gols por período e o total. Creditar o gol contra à equipe adversária. Registrar em ordem cada cobrança de desempate, com cobrador e resultado, e apresentar a disputa de pênaltis separadamente. |
| RF06 | Concluir e revisar | Conferir escalações, ocorrências, placar e vencedor quando houver. Registrar encerramento, suspensão ou W.O., inclusive relato e decisão da arbitragem. Em W.O., registrar a decisão administrativa sem gerar gols fictícios para atletas. |
| RF07 | Publicar e compartilhar | Publicar a versão conferida no hub. Cada partida aparece com equipes, modalidade, data, situação e resultado. Ao abri-la, o visitante vê o resumo por período e as ocorrências liberadas. A ação de compartilhar fornece o link permanente. |
| RF08 | Administrar | O painel reúne partidas, responsáveis pela edição e situação da súmula. O administrador gerencia permissões, revisa pendências e pode publicar, retirar uma publicação ou retificá-la com registro de autor, data e motivo. |

### Conteúdo das súmulas por modalidade

As três modalidades compartilham identificação, escalações, gols, disciplina, relato da arbitragem e resultado. O perfil da modalidade determina os campos e os eventos disponíveis à mesa.

| Perfil | Conteúdo específico proposto |
| --- | --- |
| Futsal | Reproduzir os registros das duas páginas da súmula da Copa 13 Loucos 2026. Incluir dois árbitros e mesa, gols e faltas acumuladas por equipe e período, inclusive após a sexta falta. Oferecer gol, gol contra, amarelo, segundo amarelo, vermelho direto, falta acumulada, tempo técnico, troca de goleiro e outra ocorrência. Registrar motivo e retorno autorizado quando aplicável. |
| Fut7 | Identificar campo e comissão de arbitragem, registrar substituições e ocorrências disciplinares. Habilitar faltas coletivas, tempos técnicos e sanções temporárias conforme o regulamento adotado. |
| Futebol de campo | Identificar campo, árbitro e assistentes. Registrar substituições com quem saiu e quem entrou, acréscimos e, quando previstos, prorrogação e desempate por pênaltis. |

O modelo de futsal contém 15 linhas por equipe, uma marcação para atletas de 2011 e espaços de assinatura dos responsáveis e capitães. Para uso em outras edições, a proposta é configurar o ano de referência e a quantidade de relacionados conforme o regulamento. A forma de atestar a conferência da súmula e os regulamentos de referência do fut7 e do campo ficam para validação com a organização.

## Requisitos não funcionais

- **Uso em campo.** Permitir preencher, revisar e consultar a partida em celular e desktop. Na tela estreita, a mesa deve conseguir identificar equipe, período e placar ao lançar um evento, sem depender de rolagem horizontal.
- **Identidade e acessibilidade.** Usar vermelho grená, branco e dourado como cores predominantes. Identificar equipes, cartões, erros e estados também por texto ou símbolo. Prever contraste legível, navegação por teclado e alvos de toque adequados. A direção de arte será definida a partir das referências de UX/UI.
- **Integridade.** Confirmar a gravação de cada lançamento. Uma tentativa repetida após falha de conexão deve produzir um único evento. Se dois operadores editarem a mesma versão, sinalizar o conflito antes de sobrescrever dados.
- **Privacidade.** Expor somente os campos aprovados para a consulta pública. Manter restritos os anos de nascimento, os dados dos responsáveis, os atestes e os relatos internos. Para categorias de base, propõe-se identificar atletas publicamente pela camisa até que a organização defina a política de divulgação nominal.
- **Rastreabilidade.** Preservar a versão publicada durante uma retificação em rascunho. Ao republicar, atualizar resultado e ocorrências juntos, indicar a revisão e manter o mesmo endereço.

## Arquitetura proposta

**Aplicação web.** Next.js hospedado na Vercel, com páginas públicas para o hub e as súmulas e área autenticada para operação e administração. A camada de domínio concentra o cálculo do resultado e as regras por modalidade, para que o painel, a página pública e a futura API usem o mesmo critério.

**Dados e acesso.** Supabase com PostgreSQL para persistência e Supabase Auth para login com Google. Aplicar autorização no servidor e políticas de acesso por linha no banco. O acesso de visitante lê apenas a representação pública da versão publicada. A autenticação pelo Google, por si só, concede apenas acesso de consulta.

**Modelo de dados.** Cada partida identifica a modalidade, o perfil de regras utilizado, as duas equipes e seus participantes naquele jogo. Ocorrências e cobranças de desempate pertencem à partida. O registro de publicação identifica qual revisão está visível. Usuários, papéis e atribuições de partida controlam a edição. O resultado publicado deve poder ser associado futuramente a uma partida do módulo de campeonatos por identificador estável.

**Endereço público.** Usar a rota de primeiro nível `/{equipe-a}-x-{equipe-b}-{ano}-{mes}-{dia}-{identificador}`, por exemplo `/uniao-x-estrela-2026-06-14-7f3a92`. A data é a da partida. O identificador único distingue confrontos repetidos no mesmo dia. Fixar o endereço na primeira publicação para preservar links compartilhados mesmo após correção dos nomes ou da data. Uma partida sem publicação ativa não deve expor conteúdo pelo link direto.

**Consumo futuro.** Reservar o mesmo identificador para uma consulta como `GET /api/v1/partidas/{identificador}`, com modalidade, equipes, períodos, placar, pênaltis, situação, ocorrências públicas e revisão. A página HTML compartilhável integra o MVP. A interface JSON versionada entra no roadmap.

## MVP e critérios de aceite

O primeiro lançamento entrega os três perfis de súmula, a entrada com Google ou como visitante, o painel administrativo, o hub e os links públicos. A competição e a fase servem para localizar o jogo e facilitar seu lançamento manual no Copa Fácil.

1. Um operador autorizado prepara uma partida de cada modalidade no celular, salva um rascunho e retoma a edição com as escalações preservadas.
2. Em um jogo de futsal, a mesa registra uma sétima falta no período e corrige um gol contra. Os totais por período e o placar final refletem os lançamentos corrigidos.
3. Em um empate decidido nos pênaltis, o público consegue distinguir o placar do jogo, o resultado das cobranças e a equipe vencedora.
4. Um visitante encontra a partida publicada pelo hub ou pelo link direto, sem login. A consulta pública omite rascunhos e campos privados. Uma conta sem atribuição de edição também não consegue alterar a súmula.
5. Dois confrontos entre as mesmas equipes na mesma data têm links distintos. Uma retificação atualiza a partida no link original e no hub.

## Roadmap futuro

| Etapa proposta | Entrega | Resultado para a organização |
| --- | --- | --- |
| 1. Inscrições | Cadastro de campeonatos, categorias, equipes, responsáveis e atletas, com envio e revisão das inscrições. | Reaproveitar nas súmulas os elencos aprovados pela organização. |
| 2. Gestão de campeonatos | Calendário, fases, grupos, confrontos, classificação e critérios de desempate. | Uma súmula publicada atualiza o resultado da partida e a classificação. Uma retificação recalcula os dados afetados antes de divulgar a nova tabela. |
| 3. API pública | Disponibilizar o contrato JSON versionado para consulta de partidas e súmulas publicadas. | Permitir que outros sistemas consumam os mesmos resultados apresentados às equipes. |
| 4. Amistosos e rachões | Lista de participantes, sorteio das equipes e criação de partida a partir do sorteio. | Usar a mesma súmula em jogos avulsos. |

A ordem das etapas futuras é uma proposta para priorização. A organização pode ajustar os controles do fut7 conforme o regulamento de cada competição. A publicação identifica os atletas pela camisa.
