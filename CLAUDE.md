# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Next.js 16 application built with TypeScript, React 19, and Supabase for backend services. The project is a multi-module business application with features for trip management (thn-gastos), calendar events, and real-time data synchronization.

## Development Commands

```bash
# Start development server (default port 3000)
pnpm dev

# Build for production
pnpm build

# Start production server
pnpm start

# Run ESLint
pnpm lint
```

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **React**: 19.2.0
- **Database/Auth**: Supabase (with SSR support)
- **State Management**:
  - TanStack React Query v5 for server state
  - Zustand for client state (used in calendar module)
- **UI Components**: Radix UI primitives + custom components
- **Styling**: Tailwind CSS v4 with custom animations
- **Icons**: Tabler Icons React + Lucide React

## Architecture

### Directory Structure

```
app/
├── (main)/           # Protected routes with sidebar layout
│   ├── layout.tsx    # Sidebar layout wrapper
│   ├── dashboard/
│   ├── calendario/
│   └── thn-gastos/   # Trip expense management
├── auth/             # Authentication pages (login, signup)
└── layout.tsx        # Root layout with Providers

components/
├── auth/             # Authentication forms
├── sidebar/          # Sidebar navigation components
└── ui/               # Shadcn-style UI primitives

lib/
├── hooks/            # Custom React hooks
│   └── useSupabaseRealtime.ts  # Realtime subscription hook
├── reactquery/       # React Query setup
│   ├── get-query-client.ts
│   └── providers.tsx
├── supabase/         # Supabase client utilities
│   ├── client.ts     # Browser client
│   ├── server.ts     # Server client
│   └── middleware.ts
└── utils.ts          # General utilities

modules/              # Feature modules (domain-driven)
├── calendar/         # Calendar feature
│   ├── components/
│   ├── store/        # Zustand store
│   └── mock-data/
└── thn-gastos/       # Trip expense management
    ├── components/
    ├── hooks/
    ├── services/     # Supabase data layer
    └── types.ts
```

### Module Organization

Features are organized as self-contained modules under `modules/`. Each module contains:
- **components/**: UI components specific to the feature
- **hooks/**: Custom hooks for data fetching (React Query)
- **services/**: Data access layer (Supabase queries)
- **types.ts**: TypeScript type definitions
- **store/**: Client state management (if needed)

### Supabase Integration

The app uses different Supabase clients for different contexts:

1. **Browser Client** (`lib/supabase/client.ts`): Used in Client Components and hooks
2. **Server Client** (`lib/supabase/server.ts`): Used in Server Components and Server Actions
3. **Middleware Client** (`lib/supabase/middleware.ts`): Used in middleware for auth

**Important**: Always create a new server client in each Server Component/Action. Never store in global variables (critical for Fluid compute).

### React Query Configuration

Global React Query settings in `lib/reactquery/get-query-client.ts`:
- `staleTime`: 60 seconds
- `gcTime`: 24 hours
- `refetchOnWindowFocus`: disabled (use realtime subscriptions instead)
- `refetchOnReconnect`: enabled
- Automatic retry with exponential backoff (max 3 attempts)
- No retry for 401/403/404 errors

### Realtime Subscriptions

Use `useSupabaseRealtime` hook from `lib/hooks/useSupabaseRealtime.ts` for realtime data:

```typescript
useSupabaseRealtime({
  subscriptions: [
    { table: 'trips', queryKey: ['trips'] }
  ],
  strategy: 'invalidate', // or 'update' for direct cache updates
  retry: { maxAttempts: 5 },
  heartbeat: { intervalMs: 30000 }
});
```

Features:
- Automatic retry with exponential backoff
- Heartbeat monitoring for zombie connections
- Reconnection on tab visibility change
- Supports both query invalidation and direct cache updates

### Path Aliases

TypeScript paths configured in `tsconfig.json`:
- `@/*` maps to root directory

Example: `import { createClient } from "@/lib/supabase/client"`

### Styling Patterns

- Use Tailwind utility classes
- UI components follow Shadcn patterns (components/ui/)
- Dark mode support via `next-themes`
- Responsive design with mobile-first approach

### Authentication Flow

- Login/Signup forms in `components/auth/`
- Auth pages at `/auth/login` and `/auth/sign-up`
- Protected routes use `(main)` route group with sidebar layout
- User session managed by Supabase Auth

## Key Patterns

### Data Fetching

1. **Server Components**: Use server Supabase client directly
2. **Client Components**: Use React Query hooks that call service functions
3. **Real-time Updates**: Use `useSupabaseRealtime` hook

Example service pattern (`modules/thn-gastos/services/trips-service.ts`):
```typescript
export async function getTrips(): Promise<Trip[]> {
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}
```

### Type Safety

- All Supabase tables have corresponding TypeScript types in module `types.ts`
- Use strict TypeScript mode
- Avoid `any` - prefer `unknown` or proper types

## Environment Variables

Required in `.env`:
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY`: Supabase anon/public key

## Common Tasks

### Adding a New Module

1. Create directory under `modules/[module-name]/`
2. Add `types.ts` with TypeScript types
3. Create `services/` directory with data access functions
4. Create `hooks/` directory with React Query hooks
5. Create `components/` directory with UI components
6. Add route under `app/(main)/[module-name]/`

### Adding a UI Component

- Add to `components/ui/` for reusable primitives
- Add to `modules/[module]/components/` for module-specific components
- Follow Radix UI + Tailwind pattern used in existing components

### Working with Realtime Data

1. Create React Query hook in module's `hooks/`
2. Add `useSupabaseRealtime` subscription in component
3. Use `invalidate` strategy for simplicity or `update` strategy for efficiency
4. Ensure proper cleanup on unmount

## Known Patterns

### Calendar Module
Uses Zustand for local calendar state (event selection, view mode, etc.) and mock data. Structure shows good separation between UI logic and data.

### Thn-Gastos Module
Trip expense management with real database integration. Shows complete CRUD pattern with:
- Service layer for Supabase queries
- React Query hooks for data fetching
- Real-time updates via `useSupabaseRealtime`
- Proper TypeScript typing throughout
