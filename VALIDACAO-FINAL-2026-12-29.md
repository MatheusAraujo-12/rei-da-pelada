# Homologação — chegada, reservas e destaques por pelada

## Alterações
- O próprio jogador pode marcar **Cheguei!** na agenda a partir de uma hora antes do evento, até 24 horas após o horário agendado enquanto estiver aberto. O horário vem do servidor. Confirmação antecipada não equivale a chegada. Administradores podem registrar/corrigir a chegada sem depender da janela.
- A fila da agenda é numerada por check-in e apresenta o horário. No modo chegada, novos check-ins alimentam a reserva mesmo com a partida em andamento. A fila de substituição prioriza quem já aguardava, com os recém-saídos ao final; a troca não muda a posição física do time desafiante. O administrador ainda pode escolher outro jogador quando necessário.
- Destaques são calculados por sessão encerrada, usando apenas partidas associadas. Duas sessões no mesmo dia ou uma sessão que passa da meia-noite não se misturam. O filtro do ranking acumulado é independente dos destaques. Alterações de estatísticas usam partidas canônicas, não cópias antigas.

## Evidência local
- Suíte frontend final: 141 testes aprovados em 32 arquivos, incluindo seleção de destaques por sessão.
- Backend: 15/15 testes aprovados.
- Build web e prévia standalone compilados. Aviso não bloqueante: bundle principal acima de 500 kB minificado; não é uma medição de desempenho em aparelho físico.
- Testes de integração React: chegada durante partida, substituição prioritária, persistência local da fila, cronômetro e fechamento separado de partidas/pelada. Destaques de sessões distintas no mesmo dia e edição canônica de estatísticas.

## Gate de produção — pendente
1. Instalar/usar o Firebase CLI e o emulador de Firestore, carregar as regras desta branch e executar o teste de autorização. O ambiente atual não possui Firebase CLI/emulador. O script só permite endereços locais e dados fictícios:

   `firebase emulators:exec --only firestore --project demo-rei-da-pelada-rules "npm --prefix frontend run test:rules:arrival"`

   Casos cobertos pelo script: usuário próprio, tentativa de alterar outro jogador, usuário externo, timestamp forjado, antes do horário, evento encerrado, tentativa de refazer/limpar a própria chegada, correção pelo administrador.
2. Em um Firebase dedicado à homologação, com dois celulares/usuários reais de teste, conferir fila simultânea, reserva durante partida, correção de chegada, reconexão, fechamento de pelada, ranking e avaliação. Não há comprovação de operação multiadministrador simultânea ou em dispositivo físico nesta execução.
3. A prioridade da reserva é preservada no rascunho local da sessão; a ordem inicial de check-in vem do servidor. A continuidade entre aparelhos administrativos diferentes precisa de homologação específica. Não foi implementada comprovação geográfica de chegada.
4. Partidas históricas sem vínculo verificável com uma sessão ficam no ranking acumulado, e não são misturadas artificialmente nos destaques. Conferir dados legados antes de eventual migração.
5. Seguir a lista manual de HOMOLOGACAO-2026-12-28.md e REVISAO-SEGUNDO-PLANO-2026-12-29.md. A branch de homologação e a antiga main possuem arquiteturas distintas; não realizar merge automático. Após validar o alvo, publicar regras compatíveis e frontend em conjunto. Não houve publicação ou alteração de dados de produção.

**Resultado: aprovada nos testes locais; liberação de produção condicionada à validação das regras e do fluxo em dispositivos reais.**

