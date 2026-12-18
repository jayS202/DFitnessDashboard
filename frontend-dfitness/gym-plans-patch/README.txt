GYM MANAGEMENT SYSTEM - PLANS & PRICING MODULE PATCH

This patch adds a frontend-only Plans & Pricing module using local in-memory mock data.
It uses the existing Gym Dashboard navigation context and existing lucide-react installation.
It does not connect to PostgreSQL or an API. Changes are shared across routes while the app is
running, but reset after a browser refresh. This matches the current Members module prototype.

Files included:
  src/pages/plans/types.ts
  src/pages/plans/mock-data.ts
  src/pages/plans/plans-context.tsx
  src/pages/plans/plans-page.tsx
  src/components/watermelon/capitalio-dashboard/demo.tsx (updated route dispatch)

Features:
  - List plans in responsive cards
  - Search by plan name and description
  - Filter all / active / inactive plans
  - Sort by recently added, name, and price
  - Create and edit plans
  - Activate / deactivate plans
  - Validate required name, positive whole-number duration, positive price,
    and case-insensitive unique plan name
  - Store prices in paise and display formatted INR
  - Keep inactive plans for historical references instead of deleting them
  - Provide a shared PlansProvider / usePlans hook so the future Memberships
    module can read the same in-memory plan catalog

Install:
  1. Stop the Vite development server (Ctrl+C).
  2. Back up src/components/watermelon/capitalio-dashboard/demo.tsx.
  3. Extract this ZIP into frontend-dfitness, preserving the src/ folder structure.
     Allow demo.tsx to be replaced.
  4. Run: npm run build
  5. Run: npm run dev
  6. Open /plans from the sidebar, or visit http://localhost:5173/plans.

Mock plan amounts are illustrative. Monetary values are stored as integer paise,
consistent with the plans.price_paise field in the DBML.
