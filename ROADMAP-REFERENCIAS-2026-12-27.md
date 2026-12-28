# Rei da Pelada — direção de produto e homologação

Referência indicada pelo proprietário: sessão `6a98df461a58819197a107934c6a6914` (27/12/2026). Objetivo: dinâmica de organização de peladas inspirada no Chega+ e linguagem visual esportiva inspirada no Appito, com código, marca, componentes e identidade próprios.

## Evidência disponível

- Arquivos enviados na conversa: IMG_1523–IMG_1543 (20 arquivos identificados). A leitura textual confirmou os itens abaixo; os pixels ainda precisam ser inspecionados para uma análise visual detalhada. Quatro arquivos WebP não retornaram OCR; IMG_1535 não estava legível na tentativa de leitura.
- IMG_1523/1529: próxima pelada, data/local, sorteio, convidado, compartilhar, alterar e desmarcar; oferta de profissionais como recurso separado.
- IMG_1524/1525: financeiro (mensalidades, pagamentos, divisão de custos, relatórios) e mural (avisos e enquetes), descritos como recursos de assinatura.
- IMG_1527/1530: administração, solicitações, histórico de atividades, cadastro de jogador e convidado por posição e nível.
- IMG_1532/1533/1536/1537/1543: apelido, posição, atributos, foto, card compartilhável, estatísticas anuais, conquistas, nível de carreira e classificação do jogador.
- IMG_1540: notificações, mensagens e ajustes da conta.
- Essas telas não comprovam regras internas, comportamento sob concorrência nem todos os recursos dos aplicativos. Não houve inspeção do código ou APK do concorrente.

## Base encontrada no Rei da Pelada

- Grupos, escudos, jogadores, perfis, autoavaliação e avaliação por pares, overall e posição: existem.
- Sorteio, partida ao vivo, fila, substituição, troca, registro de estatísticas, histórico, sessão e votação pós-pelada: existem e foram trabalhados nos lotes anteriores.
- Sessões hoje têm gravação com timestamp do servidor, destinada ao histórico. Não tratar sessões históricas como eventos futuros: criar entidade separada para agenda e vincular o evento à sessão concluída.
- Navegação atual tem telas de jogadores, partida, sessões, histórico, Hall e grupo; ainda falta uma experiência centralizada de próxima pelada.

## Sequência de implementação (prioridade recomendada)

### P0 — primeira homologação e segurança dos dados

- Rodar fluxo completo em ambiente de teste, aplicar regras do Firestore e Functions compatíveis e validar dois administradores, reconexão, troca/substituição e encerramento.
- Preservar fila exata, evitar time fantasma, impedir jogadores duplicados, manter estatísticas canônicas e não apagar histórico anterior. Nenhuma alteração em produção antes dos testes.

### P1 — jornada operacional da pelada

- Tela inicial do grupo focada no próximo evento: marcar, alterar, cancelar, compartilhar e visualizar local/data/horário; histórico de alterações.
- RSVP por jogador (confirmado, indisponível, pendente), vagas, goleiros, mensalistas e convidados. Definir regra de prioridade e de fila; separar confirmação de presença do check-in real.
- Administrador registra convidado, inclusive quem chega após começar; manter ID estável, sem duplicar o participante.
- Iniciar noite pelo evento, passando lista aprovada e check-in ao sorteio já existente; permitir editar escalação antes do início sem comprometer o banco/fila.
- Após finalizar, gerar relatório, ranking, destaques, votação e compartilhar resultados; vincular evento à sessão sem gravar estatísticas duas vezes.
- Testar estados vazios, evento cancelado, RSVP repetido, limite da lista, duas pessoas confirmando a última vaga, ausência de internet, alteração/cancelamento e acesso indevido.

### P2 — experiência visual e identidade

- Interface mobile-first, com hierarquia de decisão clara: próxima pelada, confirmação, presença e partida. Reduzir ornamentos, melhorar contraste e área de toque; manter aparência esportiva própria em grafite/preto, dourado e verde de campo como opção de destaque a validar com o proprietário.
- Perfil e conquistas: retrato em card com contorno de escudo original, overall destacado, posição, atributos reais já disponíveis, estatísticas por período e evolução. Preservar métricas específicas de goleiros e jogadores de linha; não substituir o cálculo de overall por fórmula inferida de outro aplicativo.
- Hall da Fama: campo visual estilizado com escudos de jogadores por conquista, nome, posição e foto; empate explícito; versões exportáveis para compartilhar sem expor informações privadas.
- Tela de perfil, grupo, lista de convocados e partidas devem usar os mesmos tokens de cor, tipografia, espaçamento e componentes, respeitando acessibilidade e telas pequenas.

### P3 — gestão e evolução

- Financeiro: mensalidades, convidados, pagamentos manuais, entradas/saídas, rateios, saldo, relatórios e permissões. Não confundir marcação manual com cobrança automática; integração com pagamentos requer decisão própria.
- Mural com avisos e enquetes; notificações de convite, mudança de evento e lembretes; atividade administrativa auditável.
- Carreira, conquistas, ranking por temporada e compartilhamento, integrando dados existentes. Recursos sociais e contratação de profissionais entram somente após validar viabilidade e escopo.

## Decisões ainda abertas

- Prioridade de vagas (mensalista, ordem de confirmação ou chegada), prazo para confirmação, convidados e goleiros; evitar assumir regras sem validação.
- Se os jogadores terão acesso a financeiro individual, saldo do grupo ou apenas administradores.
- Tema visual final e navegação após protótipo em tamanho real; validar com o proprietário.

## Critério de liberação

Primeira versão homologável precisa completar cadastro/grupo → agendamento → confirmação e check-in → sorteio → partida/rotações/substituições → estatísticas → encerramento e histórico, com testes automatizados e execução prática em Android/Firebase isolado. Confirmar visual e exportação em tela real. Não publicar antes de validar permissões, integridade e regressões.
