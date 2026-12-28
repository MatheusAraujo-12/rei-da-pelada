# Rei da Pelada

Base reorganizada para separar frontend e backend serverless, reduzir acoplamento do React com Firebase e preparar a migracao gradual de regras criticas para Firebase Functions.

## Estrutura

```text
.
├── backend/
│   └── functions/
├── frontend/
│   ├── public/
│   └── src/
│       ├── app/
│       ├── components/
│       ├── context/
│       ├── features/
│       ├── hooks/
│       ├── services/
│       │   ├── api/
│       │   └── repositories/
│       ├── styles/
│       └── utils/
├── firebase.json
├── firestore.indexes.json
├── firestore.rules
├── storage.rules
└── netlify.toml
```

## Frontend

Instalacao e execucao local:

```bash
cd frontend
npm install
npm run dev
```

Build local:

```bash
cd frontend
npm run build
```

O deploy no Netlify usa o arquivo `netlify.toml` na raiz com `base = "frontend"`.

## Backend

Estrutura inicial preparada para Firebase Functions:

```bash
cd backend/functions
npm install
```

As Functions contêm comandos de partidas, estatísticas e progressão. Valide funções e regras em um projeto Firebase separado antes do deploy.

## Firebase

Os arquivos `firebase.json`, `firestore.rules`, `firestore.indexes.json` e `storage.rules` foram adicionados para centralizar a configuracao do monorepo.

As regras fazem parte desta versão e precisam ser homologadas com contas de teste antes de serem publicadas. Consulte HOMOLOGACAO-2026-12-28.md.

