<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## TypeScript and domain modeling rules

- Keep TypeScript strictness enabled. Do not weaken `strict` or the additional strict compiler options in `tsconfig.json` to silence errors; fix types at their source.
- Do not use `any`, implicit `any`, unchecked type assertions, or non-null assertions. Prefer `unknown` at untrusted boundaries and narrow it with runtime checks or schema validation.
- Give exported functions, API contracts, component props, and shared state explicit types. Reuse shared domain types instead of repeating inline unions or loosely typed objects.
- Keep type contracts with their owning module: use adjacent `types.ts` files for module-specific component/API contracts and feature-scoped files under `src/lib/types/` for shared domain models. Do not create empty type files or a catch-all global types file.
- Model finite business values (roles, employee status, approval state, attendance state, and similar domain categories) with a shared string `enum`. Use enum members in comparisons and defaults rather than raw string literals.
- Keep API JSON values aligned with the enum string values. Validate data received from outside the application before treating it as a trusted domain type.
- Prefer discriminated unions for state that has mutually exclusive shapes, and avoid optional properties when a required value or explicit `null` better represents the domain.
- Every `switch` over a domain enum must handle all members; use an exhaustive `never` check when appropriate.
