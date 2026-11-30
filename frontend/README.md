# NovaTrend — Customer E-Commerce Storefront (React + TypeScript + Vite)

Premium customer-facing e-commerce storefront for **NovaTrend Cambodia**, specializing in authentic international beauty, skincare, and cosmetics brands.

---

## 1. Technology Stack
- **React 19** + **TypeScript** (strict mode)
- **Vite 6** + **Tailwind CSS v4**
- **React Router v7**
- **TanStack Query v5** (server state, caching, pagination)
- **Zustand v5** (persisted client preferences: `EN/KH` language, `USD/KHR` currency, guest cart token, auth session)
- **React Hook Form** + **Zod** (accessible schema-validated forms)
- **Axios** (centralized `/api/v1` client with `Bearer` token and `X-Cart-Token` interceptors)
- **Lucide React** icons & **GSAP** (subtle reduced-motion-safe editorial reveals)
- **Vitest** + **React Testing Library**

---

## 2. Local Development & Build Commands

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

- **TypeScript Strict Check**: `npm run typecheck`
- **Automated Tests**: `npm test`
- **Production Bundle**: `npm run build`
