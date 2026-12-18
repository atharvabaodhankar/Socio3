# Socio3 web app

The Socio3 web app: React 19, Vite and Tailwind CSS v4. See the [root README](../README.md) for how the system works and how the code is laid out.

> This project is retired and no longer maintained.

```bash
npm install
cp .env.example .env    # fill in the VITE_* values
npm run dev             # http://localhost:5173
npm run build           # production build in dist/
npm run lint            # ESLint
```

Every `VITE_*` variable is compiled into the public JavaScript bundle, so never put a secret in `.env` here. Secrets (Pinata upload key, faucet password, PayU and Groq keys) belong in `backend/.env`.
