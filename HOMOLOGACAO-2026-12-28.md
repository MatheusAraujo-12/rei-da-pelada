# Rei da Pelada — homologação local 28/12/2026

## Entrega
Cópia de trabalho independente da pasta original da Área de Trabalho. Não houve publicação, alteração de dados da produção ou atualização do GitHub. O repositório remoto identificado (MatheusAraujo-12/rei-da-pelada, main) contém uma arquitetura diferente da cópia local; deve ser reconciliado em branch de homologação antes de qualquer publicação.

## Bugs críticos
- Substituição: preserva o lugar do jogador que entra/sai na fila; jogadores adicionados durante a noite não são removidos por uma reconstrução indevida dos times. Troca de time e comandos do servidor retornam estado confirmado, incluindo o relógio.
- Segundo plano: recuperação do estado local por grupo, guarda imediata de ações e sincronização serializada. Cronômetro baseado no tempo de parede (não depende de setInterval executando em segundo plano). Login repetido não força redirecionamento. Encerramento não limpa o rascunho até confirmar escrita; escrita idempotente reduz duplicações.
- Estatísticas: somente participantes reais (incluindo substituídos) são contabilizados; validação de IDs na edição e finalização; histórico lê partidas canônicas; editor disponível no relatório pós-jogo para administradores. Placar e resultados são derivados dos totais corrigidos. O histórico já corrompido não foi alterado automaticamente.

## Melhorias
- Agenda: marcar/alterar/desmarcar pelada, data/local/vagas, confirmações, lista de espera, check-in do administrador, convite compartilhável e acesso ao sorteio com os jogadores da lista. Critério proposto: ordem de confirmação para vagas; prioridade de quem chegou na pré-escalação.
- Avaliação pós-jogo: MVP por foto e notas individuais opcionais, sem nota automática; a interface evita autoavaliação e oferece feedback de envio. Janela existente de 24 horas preservada.
- Navegação reorganizada (Agenda, Elenco, Jogo, histórico acessível ao administrador). Visual com identidade própria esportiva, verde de campo e acento dourado; não é cópia de interfaces dos concorrentes.

## Validação automatizada
- Frontend: 91 testes, 21 arquivos, todos passaram.
- Backend: 15 testes, todos passaram.
- Os testes cobrem modelos de agenda, componentes de confirmação e votação, cronômetro, restauração, escrita local pendente, concorrência de encerramento, seleção, substituições, histórico e estatísticas.

## Homologação manual obrigatória antes de produção
Usar grupo e usuários de teste em projeto Firebase de homologação, nunca dados reais. Publicar regras e Functions nessa instância antes de conectar o frontend.
1. Agendar, editar e cancelar um evento. Com dois usuários, confirmar/recusar; ultrapassar as vagas, conferir lista de espera; check-in do admin e preparar escalação.
2. Sortear quatro times com reserva; substituir jogador de A por jogador de C e confirmar que o jogador de A ocupou a vaga de C; desfazer; trocar jogadores; adicionar atrasado; repetir após troca de partida.
3. Marcar gol, assistência e gol contra; colocar o app em segundo plano, bloquear a tela por dois minutos, retomar. Conferir placar, times, tempo e timeline. Repetir com app encerrado e reaberto, durante pausa e sem rede.
4. Simular falha de rede na finalização. Conferir preservação do rascunho; restabelecer rede e tentar novamente sem duplicar partida.
5. Encerrar partida e noite. Editar estatísticas no detalhe da noite; conferir histórico, placar, rankings, participantes e ausência de reservas que nunca jogaram.
6. Com dois usuários participantes, testar voto MVP, notas opcionais, impedir autoavaliação, envio duplicado e expiração da janela; conferir regras e permissões de administrador/membro.
7. Testar Android físico (Capacitor), navegadores mobile/desktop, tema claro, compartilhamento e comportamento com dois administradores atuando simultaneamente.

## Limites conhecidos
A execução em segundo plano foi tratada por recuperação temporal e persistência, não por serviço Android contínuo. Não houve teste em dispositivo Android, emulator Firebase ou implantação Netlify. As novas regras Firestore precisam ser compiladas/testadas no ambiente de homologação. Não foi refeita automaticamente a progressão/overall histórico ao editar resultados antigos; exige recomputação com migração controlada. Não há notificações push, pagamentos ou novos perfis convidados na agenda. A validação de voto no cliente não substitui uma revisão adicional de regras de elegibilidade no servidor. Claude Code não pôde operar pela rede desta execução; Gemini e Copilot não foram usados de forma verificável.

## Inicialização e branch de homologação — 28/12/2026

- Inicialização em fases: autenticação confirmada, perfil e grupos carregados, entrada direta na agenda do último grupo (ou retomada da partida ativa). Sem telas intermediárias.
- Erro de rede não é confundido com perfil/grupo inexistente. Há tentativa novamente e tempo limite na leitura dos dados.
- Listeners de outro usuário/grupo não sobrescrevem o estado atual. Cadastro e login têm formulário real, labels, autocomplete e controle de visibilidade da senha.
- Preferência de último grupo gravada somente por UID; sessão ativa tem prioridade na próxima abertura.
- A branch de teste tem a arquitetura frontend/ e backend/functions/ da cópia local, diferente da antiga main. Não faça merge automático. Use o Firebase de homologação, nunca o de produção, e teste as regras, Functions e app antes do merge.
- O checkout remoto de homologação web não contém `.env.local`, credenciais do Firebase, chaves de assinatura, dependências, caches ou a pasta Android gerada. A cópia de trabalho local conserva o projeto Android original. Para trabalho nativo futuro, sincronize essa pasta e os recursos separadamente, sem chaves locais.

### Como testar localmente (web)
1. `cd frontend` e `npm ci`.
2. Configure `.env.local` a partir de `.env.example` com as variáveis de um Firebase dedicado a testes.
3. Verifique o projeto alvo explicitamente antes de publicar regras/Functions. Não há alias Firebase de produção na branch remota.
4. `npm run dev` (ou `npm start`) e use a URL indicada pelo Vite.
5. Teste abertura sem login, login, recarga com sessão persistida, troca de grupo, reinício durante jogo, conta sem perfil/grupo, erro de conexão e logout.
