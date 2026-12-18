GYM MANAGEMENT SYSTEM — ACTIVITY LOG PATCH

This patch adds the Activity Log module at /activity.

FILES
- src/pages/activity/types.ts
- src/pages/activity/activity-context.tsx
- src/pages/activity/activity-page.tsx
- src/components/watermelon/capitalio-dashboard/demo.tsx (updated route/provider integration)

INSTALL
1. Stop the Vite dev server.
2. Extract this ZIP into your frontend-dfitness project root.
3. Allow the existing demo.tsx file to be overwritten.
4. Run: npm run build
5. Start the app and open Activity Log from the System section of the sidebar.

FEATURES
- Chronological activity stream for members, plans, memberships, payments, and reminders.
- Tracks new, updated, and deleted records by observing the existing frontend contexts.
- Shows field-level before/after values for tracked changes.
- Search, entity filter, action filter, and 7/30/90-day or all-time date range.
- CSV export of the currently filtered events.
- Preloaded records with createdAt timestamps appear as initial demo creation events.

IMPORTANT LIMITATIONS
- Activity is tracked in browser memory and resets on refresh.
- It is a frontend demonstration, not a security-grade audit trail. A production implementation must write audit_logs records on the server in the same transaction as the business change, and must not trust client-generated audit entries.
- The audit projection intentionally excludes member contact details, addresses, and health notes.
- The current DBML uses UUID for audit_logs.entity_id, while the existing demo fixtures use human-readable IDs. Map the real UUIDs when connecting the backend.
