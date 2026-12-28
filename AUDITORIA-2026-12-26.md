# Rei da Pelada — Auditoria inicial (26/12/2026)

## Estado da entrega
Cópia local de homologação. A pasta original da Área de Trabalho não foi modificada. Nenhum deploy, operação autenticada em Firebase real ou ação de pagamento foi realizado.

## Arquitetura observada
- React 19 + Vite + Capacitor Android; Firebase Auth/Firestore; Functions Node.
- Código de partida contempla fila, escalação, cronômetro, eventos, ranking, avaliação e histórico. O README ainda descreve o backend como scaffold, embora existam callables de partida.
- A pasta original não é reconhecida como repositório Git; versionar a próxima etapa antes de sincronizar alterações.

## Correções implementadas
- Substituição: troca na posição exata do jogador que entra, inclusive time de espera ou banco avulso. Frontend e backend seguem a mesma regra. Mantém tamanho dos times, ordem da fila e jogadores únicos.
- Rotação: não desfaz substituições ao fim da partida; considera somente equipes não vazias e externas à partida ativa.
- Fila: pré/pós-jogo usa índices absolutos e não apresenta slots vazios; reordenação preserva reservas e equipes ativas.
- Sorteio automático: distribui posições e notas entre equipes com capacidade limitada, preservando a ordem de entrada da lista para determinar excedentes. Isso não equivale à futura ordem de chegada registrada no app.

## Verificação
- Frontend: 61/61 testes em 10 arquivos (Vitest).
- Backend: 12/12 testes automatizados (Node).
- ESLint frontend e backend: concluído sem erros reportados.
- Build frontend: sucesso. Avisos de tamanho do bundle principal (~923 kB minificado) e base Browserslist antiga.
- NÃO validado: Android físico, login e regras Firestore de ponta a ponta, concorrência com dois administradores, operações em produção, sessão completa com dados reais. Necessário teste em ambiente isolado antes de publicar.

## Benchmark funcional: Chega+
A análise foi feita com informações públicas das lojas e do site oficial, não por cópia de APK, código, assets ou interface. Fontes: https://www.chegamais.app/ ; https://play.google.com/store/apps/details?id=app.chegamais.com.chegamais ; https://apps.apple.com/br/app/chega/id1084859198 .

| Área | Rei da Pelada / situação | Próxima etapa |
|---|---|---|
| Grupo, jogadores, perfis | base encontrada | verificar convites e permissões |
| Confirmação de presença | paridade não confirmada | implementar agenda, goleiros, confirmados, mensalistas/convidados e espera |
| Ordem de chegada | paridade não confirmada | check-in e política de prioridade |
| Sorteio e partida ao vivo | base existente, melhorias nesta auditoria | validar dispositivo e evento a evento |
| Substituições, fila e troca | corrigido no código; testes automatizados | homologar fluxo completo e concorrência |
| Estatísticas, ranking, avaliação e histórico | módulos existentes | testar filtros, períodos e destaques |
| Financeiro da pelada | não confirmado | caixa, cobranças, saldos e permissões; pagamentos exigem escopo próprio |
| Eventos sociais | não confirmado | presença em churrasco, rateio, despesas |
| Compartilhamento e notificações | compartilhamento nativo identificado; demais itens não confirmados | exportação de ranking/listas, lembretes push |
| Suporte e clube de benefícios | não confirmado | fluxo próprio e parcerias, sem copiar conteúdo nem marca |

## Assistentes externos
Claude Code instalado, mas a execução da auditoria retornou erro de acesso à API (ENOTFOUND) após aviso de modelo não reconhecido. Gemini Code Assist encontrado como extensão VS Code; não foi encontrado CLI Gemini. Copilot retornou CLI não instalada. Nenhuma resposta de auditoria externa foi obtida.

## Primeiro teste local
```powershell
cd frontend
npm start -- --host 127.0.0.1
```
Abra o endereço que o Vite mostrar. Utilize um Firebase de teste ou emuladores e um grupo fictício, não dados de uma pelada real.

## Segundo lote — Hall da Fama, edição de estatísticas e prévia offline
- Hall da Fama com destaques por dia (incluindo empates), categorias de gols, assistências, desarmes, defesas, dribles, falhas, gols contra e cartões, filtros por período, ranking e busca por nome. Identidade visual própria do Rei da Pelada; benchmark baseado em referências públicas, sem reprodução de código/arte proprietária.
- Edição da partida por jogador, inclusive participantes históricos, goleiros, gols contra e cartões; placar manual ou sugestão quando a atribuição a times é inequívoca; feedback de erro e bloqueio de salvamento repetido.
- Marcação ao vivo de cartões, correção de desfazer gol com assistência e atualização do resultado por jogador na edição. Relatórios passam a buscar partidas canônicas quando há identificadores, para não exibir cópias antigas.
- Verificação: 72 testes frontend, 13 backend, lint frontend/backend aprovados e build de produção compilado. A prévia offline foi compilada separadamente e teve sua renderização DOM, abertura do editor e salvamento fictício em memória verificados com jsdom; a aparência em tela física ainda não foi inspecionada.
- A prévia `history-preview.html` usa dados fictícios. O bundle autônomo `Preview-Hall-da-Fama.html` está na pasta `work` e na Biblioteca. Não usa Firebase; alterações de demonstração são descartadas ao recarregar.
- O REA retornou `capability_unavailable` por ADB ausente do PATH; SDK, emulador e APK de terceiros não foram localizados. Nenhum aplicativo concorrente foi instalado ou excluído. Sem publicação ou alterações no Firebase real.
- Pendências: homologação no Android físico/emulador e Firebase de teste; revisar efeito das edições retroativas na progressão/métricas históricas; avaliação prática do Chega+ e outros apps quando houver Android disponível.
