# Revisão de segundo plano e retomada — 29/12/2026

## Causa e solução
- A prévia desmontava a partida a cada navegação e recriava o cronômetro com a duração inicial. Agora o controlador permanece montado, separado por grupo, mesmo em outras telas.
- No aplicativo autenticado, a sessão permanece montada enquanto conta, grupo e permissão de administrador permanecem os mesmos. Ao mudar grupo/conta, recarrega-se apenas o rascunho do grupo correspondente.
- Cronômetro baseado em duração, pausa e timestamp absoluto. Não exige execução contínua de JavaScript; atualiza imediatamente ao retornar. Intervalos de renderização são suspensos quando a partida não está visível. Ao chegar a zero, a partida fica aberta para decisão do administrador.
- Pausas são preservadas; alteração manual do relógio ou acréscimo de tempo não retoma uma partida pausada.
- Rascunho local preserva escalações, placar, estatísticas, eventos, histórico, anotações e referência temporal. A escalação manual incompleta também é retomável. Novo preparo pela agenda é reconhecido sem descartar uma noite ativa.
- Sincronização: primeiro estado remoto existente pode recuperar partida se não houver rascunho; respostas antigas não sobrepõem edição pendente e confirmação tardia não recria rascunho apagado. Retorno à tela, à rede e foco tenta sincronizar pendências.
- Agenda e relatório recalculam prazo de avaliação ao retornar ao primeiro plano.

## Verificação
- Frontend: 131 testes de 31 arquivos, aprovados.
- Backend: 15 testes aprovados.
- Build web e prévia standalone aprovados.
- Smoke da prévia compilada: iniciou em 10:00, navegou para agenda e retornou em 08:47 após 73 segundos simulados; permaneceu 08:47 após pausa e 120 segundos fora do ranking; retornou da dashboard após expirar exibindo 00:00.

## Limites e homologação
- A implementação não cria um serviço nativo Android em execução permanente. A plataforma pode suspender a aplicação; o tempo real é recuperado no retorno, inclusive se o rascunho sobreviver ao fechamento. Não garante notificações sonoras no instante da expiração com a tela bloqueada.
- Testes simulados não substituem validação em Android/iOS físico, perda real de rede, encerramento forçado, armazenamento indisponível e administração simultânea com backend de homologação. Não publicar em produção sem essa conferência.
