# Auditoria pré-lançamento — 30/12/2026

## Validação executada
- Frontend: 147 testes em 34 arquivos, build Vite concluído. Casos de encerramento de partida separado da pelada, cronômetro/background, restauração, gol/assistência, substituição, fila por chegada, ranking, avaliações, login, agenda e histórico.
- Backend: 19 testes automatizados aprovados.
- Firestore emulator, projeto exclusivamente fictício `demo-rei-da-pelada-rules`: regras carregadas e teste real do cliente e Admin SDK concluído (exit 0). Foram testados acesso indevido, flags GPS forjadas, timestamps, proteção de progressão, sessão inexistente/expirada, participante, voto repetido/autovoto e notas fora da faixa, três solicitações concorrentes de progressão/penalidades e atualização de parecer individual sem duplicação. Nenhum dado de produção foi usado.
- Firebase de produção: hashes SHA-256 do conteúdo ativo de Firestore/Storage correspondem ao pacote anterior publicado; nove funções anteriores listadas; Places restrita ao serviço necessário, versão 1 do secret ativa; nenhuma concessão IAM `allUsers`/`allAuthenticatedUsers` no projeto ou bucket. Proteção contra exclusão da base e PITR desativadas. Consultas administrativas REST a Authentication/App Check retornaram 403, portanto não houve validação completa dessas configurações por API.

## Correções desta revisão
- Progresso aplicado somente com ID de partida persistida; usa dados canônicos, transação com marcador no documento de partida e atualização conjunta dos jogadores. Perfil global exige associação registrada pelo próprio usuário, além de participação no grupo.
- Avaliação pós-sessão: participante, alvo participante, prazo de 24h a partir da data gravada, notas entre 1 e 5, sem autovoto e sem reenvio; penalidades transacionais.
- Avaliação individual: callable protegida, avaliação de outro integrante, substitui parecer anterior sem inflar número de avaliações; escrita direta permanece bloqueada para membro comum.
- Criação de vínculo com grupo não copia progressão de outro grupo; atualização de perfil não grava os campos de progressão e avaliações administrativas do perfil global. Regras protegem esses campos e o marcador de processamento da partida.
- A entrada tardia por ID resolve o documento oficial do elenco. Estatísticas locais da pelada usam a partida confirmada pelo servidor; reenvio do mesmo ID não soma novamente. A evolução pendente é registrada localmente para retry com o ID canônico ao reconectar ou reabrir o grupo.

## Limites e gates antes de publicar
- Não foi realizada publicação do frontend, nem alteração das regras/funções ativas nesta auditoria. O pacote atualizado requer implantação coordenada de frontend, funções e regras; regras novas isoladas podem bloquear fluxos da versão anterior.
- O teste automatizado não substitui um teste em dois celulares reais: trocar telas/aplicativos, bloquear a tela, perder wi-fi, voltar, finalizar partida, entrar no próximo jogo, editar estatísticas, avaliar, testar GPS no limite de 30 m e revisão administrativa. Coordenadas informadas pelo cliente não são prova infalível contra GPS simulado ou aparelho adulterado.
- A escrita direta de snapshots de partida por dois administradores ainda pode conflitar; teste multiadministrador com controle de revisão/mesclagem explícita é um gate de produção. A idempotência de progressão não garante que cada snapshot concorrente seja preservado.
- A edição/exclusão de partidas recalcula rankings agregados a partir dos registros, mas não reaplica retroativamente toda a evolução de atributos (ganhos, perdas e avaliações). Exige desenho específico de histórico e recálculo antes de prometer consistência retroativa de overall.
- App Check opcional no cliente/funções; não foi ativada imposição para não bloquear versões legítimas antes da configuração e teste. Avaliar proteção de exclusão da base, backup/PITR e orçamento antes de produção. A exclusão protegida evita exclusão da base, não substitui backup de documentos.
- Auditoria de dependências em advisories atualizados e teste presencial completo ainda pendentes. Testes anteriores incluem mocks; não representam garantia de ausência de bugs.

**Gate:** suite automatizada e integração de segurança aprovadas; lançamento condicionado ao teste real, controle de edição simultânea e publicação coordenada.
