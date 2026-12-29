# Check-in por localização — homologação

**Ambiente definido em 29/12/2026:** o proprietário confirmou que o projeto Firebase `sample-firebase-ai-app-198c0` (Rei da pelada), ainda sem uso ativo, será o ambiente de produção. A Places API (New) foi habilitada nele, com cotas diárias iniciais de 100 buscas Text Search e 150 Place Details. O projeto não deve ser substituído nem deve ter seus dados removidos. A implantação das funções e regras requer a validação do emulador; a publicação do frontend é uma etapa separada.

- A confirmação de presença antecipada continua disponível sem GPS. O botão Cheguei! exige localização precisa, leitura recente e confirmação no servidor. A distância geodésica mais a margem de precisão reportada pelo dispositivo deve ser de até 30 m. O horário de chegada é gerado pelo servidor, preservando a prioridade da fila e impedindo reordenação por um novo check-in.
- Um administrador pode registrar ou desfazer manualmente a chegada de qualquer jogador do elenco enquanto a agenda estiver ativa, sem GPS e sem a janela de horário do jogador. Depois do encerramento, a edição de presença continua disponível no relatório da pelada. Registros manuais não recebem o selo GPS verificado. Peladas antigas sem place ID precisam atualizar o endereço para habilitar o check-in GPS.
- A busca usa a Places API (New), no servidor. Somente o identificador do lugar e o nome fornecido pelo administrador são guardados; as informações do Google são consultadas sob demanda. Coordenadas dos jogadores não são persistidas. Não se usa monitoramento em segundo plano. GPS reportado pelo dispositivo não é prova infalível contra falsificação.
- O raio é medido a partir do ponto do Google para o local selecionado. Verifique se esse ponto representa o campo correto; se corresponder a uma entrada distante, use o registro manual e revise o local. Não amplie silenciosamente o raio.

## Ativação pendente

1. No projeto Google Cloud selecionado, confirme a Places API (New), cobrança, cotas e alertas. Crie uma chave restrita à Places API e mantenha-a exclusivamente no servidor; não inclua no frontend, Git ou mensagens.
2. Registre a chave no Secret Manager com `firebase functions:secrets:set GOOGLE_PLACES_API_KEY --project sample-firebase-ai-app-198c0`. A função `agendaGeo` declara essa dependência.
3. Execute o emulador Firestore com `firestore.rules` e `npm --prefix frontend run test:rules:arrival` usando o projeto fictício `demo-rei-da-pelada-rules`. Após a validação, publique funções e regras no projeto explicitamente selecionado. Teste o frontend em ambiente de prévia antes da publicação.
4. Em HTTPS e em aparelhos Android/iOS reais, valide a permissão precisa, recusa, GPS impreciso, dentro/fora de 30 m, duplicidade, registro manual fora da janela, ordem das reservas e atualização do endereço. O projeto Android local recebeu as permissões de localização; confirme-as também no scaffold nativo usado para publicar.

A prévia de design usa locais e registros simulados, sem solicitar GPS real nem consultar o Google. A integração real depende dos passos acima.
