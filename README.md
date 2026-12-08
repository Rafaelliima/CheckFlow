<div align="center">

<img src="public/icons/pwa-512.svg" alt="CheckFlow Logo" width="80" />

# CheckFlow

**Análise e verificação de equipamentos com extração inteligente via IA — 100% local**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![IndexedDB](https://img.shields.io/badge/IndexedDB-Dexie-3FCF8E?style=flat-square)](https://dexie.org)
[![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?style=flat-square&logo=google&logoColor=white)](https://aistudio.google.com)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)

</div>

---

## O que é

CheckFlow é uma PWA local-first para verificar equipamentos físicos a partir de documentos PDF. Faça upload do relatório, a IA extrai todos os itens automaticamente, e você marca cada equipamento como **OK**, **Pendente** ou **Divergência** — sem necessidade de login e com todos os dados salvos localmente no navegador via IndexedDB (Dexie).

---

## Funcionalidades

| | |
|---|---|
| **Extração via IA** | Envie um PDF e o Gemini identifica e estrutura todos os equipamentos encontrados |
| **Checklist marcável** | Marque cada equipamento como `Pendente`, `OK` ou `Divergência`, edite detalhes e adicione notas |
| **Armazenamento local** | Tudo salvo localmente no IndexedDB com transações atômicas e solicitação de storage persistente |
| **Sem login** | Acesso imediato ao dashboard e às rondas sem autenticação |
| **Gestão de divergências** | Visão global de itens divergentes entre rondas com resolução manual |
| **Exportar PDF** | Gere um relatório completo da análise com um clique |
| **PWA** | Instalável como app no desktop e mobile |

---

## Stack

<table>
  <tr>
    <td><b>Frontend</b></td>
    <td>React 19 + TypeScript + Vite</td>
  </tr>
  <tr>
    <td><b>Estilo</b></td>
    <td>Tailwind CSS v4</td>
  </tr>
  <tr>
    <td><b>Banco local</b></td>
    <td>Dexie (IndexedDB)</td>
  </tr>
  <tr>
    <td><b>IA</b></td>
    <td>Google Gemini via <code>@google/genai</code> (Vercel Serverless Function)</td>
  </tr>
  <tr>
    <td><b>PDF (leitura)</b></td>
    <td>pdfjs-dist</td>
  </tr>
  <tr>
    <td><b>PDF (geração)</b></td>
    <td>@react-pdf/renderer</td>
  </tr>
  <tr>
    <td><b>Testes</b></td>
    <td>Vitest + Testing Library</td>
  </tr>
</table>

---

## Configuração local

### Pré-requisitos

- Node.js 18+
- Chave de API do [Google Gemini](https://aistudio.google.com)

### Passo a passo

**1. Clone e instale**

```bash
git clone https://github.com/seu-usuario/checkflow.git
cd checkflow
npm install
```

**2. Variáveis de ambiente**

```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=sua_chave_gemini
```

> `GEMINI_API_KEY` é usada **apenas no servidor**, pela function `api/extract-equipment.ts`
> (Vercel Serverless Function) — ela nunca entra no bundle enviado ao navegador. Ao configurar
> o projeto na Vercel, defina essa variável no painel (sem prefixo `VITE_`).

**3. Rode**

```bash
npm run dev
# http://localhost:3000
```

> `npm run dev` (Vite puro) não serve a pasta `api/`. Para testar a extração via IA
> localmente, use `npx vercel dev` (requer `vercel login`/projeto vinculado), que sobe o
> front e as Serverless Functions juntos.

---

## Scripts

```bash
npm run dev          # Servidor de desenvolvimento
npm run build        # Build de produção
npm run preview      # Preview do build
npm test             # Roda os testes
npm run lint         # Verificação de tipos TypeScript
```

---

## Deploy

O projeto inclui `vercel.json` configurado para SPA. Conecte o repositório na Vercel e defina a variável de ambiente no painel:

- `GEMINI_API_KEY`
