# HRMS Frontend

Next.js 16.5.1 App Router frontend using TypeScript, Tailwind CSS, and TanStack Query. Authentication and employee data are provided by the NestJS API with MongoDB; JWTs are kept in an HttpOnly session cookie by the Next.js API proxy.

## Setup

1. Run `npm install` from this folder.
2. Set `BACKEND_API_URL` in `.env.local` to the NestJS API base URL (defaults to `http://localhost:3001/api`).
3. Start the NestJS backend and MongoDB, then run `npm run dev` and open `http://localhost:3000`.

Tailwind is processed through `@tailwindcss/postcss` to avoid a custom Turbopack CSS loader. Employee signup requires an authorized email configured by the backend; admin onboarding requires an authenticated admin or superadmin account.