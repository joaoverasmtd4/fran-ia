# Fran IA — app

Esqueleto da tela do sistema de gestão de barbearia (Vite + React + TypeScript + Tailwind 3).

## Como instalar

```bash
npm install
cp .env.example .env.local
```

Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em `.env.local`.
Sem essas variáveis o app abre normalmente e mostra o aviso "Ambiente ainda não configurado."

## Como rodar

```bash
npm run dev
```

## Como fazer o build

```bash
npm run build
```

O build roda a checagem de tipos (`tsc --noEmit`) e depois gera a pasta `dist/`.
Para testar o pacote gerado: `npm run preview`.
