# Auditoria de temas e idiomas — 29/12/2026

## Idiomas
- Idioma disponível em produção: português do Brasil. Inglês (US) e espanhol (ES) continuam em preparação.
- A análise estática de 163 arquivos JavaScript (excluindo prévias e testes da contagem de textos) identificou 217 chaves distintas em chamadas literais a t(), inicialmente 86 ausentes em inglês e 87 em espanhol.
- A cobertura das chamadas literais t() foi corrigida: 217/217 em pt-BR, en-US e es-ES, sem chaves faltantes.
- Antes da mudança foram identificados 272 textos JSX distintos e 76 rótulos/atributos distintos. Desses textos JSX, 240 não tinham entrada no catálogo de inglês/espanhol. O levantamento não abrange todos os textos dinâmicos, notificações, componentes condicionais e documentos jurídicos; não representa cobertura total da interface.
- Foram estabilizados os valores de posição e pé preferido dos selects de perfil para não gravar traduções no banco.
- Próxima etapa antes de liberar a escolha de idioma: localizar textos JSX e expressões, plurais, datas/valores por locale, erros, mensagens, atributos acessíveis, exportações e documentos legais. Validar todos os fluxos e papéis.

## Temas
- Clássico esportivo: verde e dourado, padrão preservado.
- Arena azul: azul-marinho/ciano.
- Aurora: violeta/lavanda.
- 234 cores decorativas foram extraídas para variáveis reutilizáveis, mantendo as cores originais como fallback. As duas paletas alternativas são aplicadas via classe no body e a preferência local é persistida.
- Gramado/linhas do campo, equipes, eventos disciplinares, estados de sucesso/erro e alguns indicadores semânticos mantêm identidade independente da paleta; componentes legados de marca passam a usar o novo acento.
- Conferência visual completa em celular e fluxos de partidas ainda requerida antes da produção.

## Internacionalização — continuação
- Conversão de 426 textos de interface em 41 módulos, incluindo atributos acessíveis; catálogo de 386 traduções novas e mensagens adicionais.
- Preferência de idioma (pt-BR, en-US, es-ES) aplicada localmente, com fallback seguro, sem modificar identificadores técnicos ou dados persistidos.
- Datas da agenda, ranking, histórico e demais telas principais seguem a preferência. Documentos legais traduzidos para consulta, com versão original em português como referência.
- 122 testes automatizados passaram (29 arquivos); build principal e build da prévia concluídos. A análise estática não encontrou chaves literais t()/tr() ausentes no catálogo. A cobertura de todos os textos gerados dinamicamente e a homologação manual em dispositivos reais permanecem pendentes.
- Não publicar em produção antes da homologação.
