# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Mobile**: Expo (React Native) with Expo Router
- **AI**: OpenAI via Replit AI Integrations (no user API key needed)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── pharma-quiz/        # Expo React Native mobile app
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   └── integrations-openai-ai-server/ # OpenAI integration server package
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Application: PharmaMind Drug Quiz App

A gamified pharmacology learning app for medical students. Features:
- Drug library with brand names + active ingredients
- AI-powered drug info auto-fill (group, indications, contraindications, side effects, mechanism)
- Two quiz modes:
  - Brand → Active Ingredient
  - Active Ingredient → Brand Names (asks for ≤50% of brands)
- No repeated drugs in a session until starting over
- Points system (10 pts per correct answer)
- Score history and statistics

## Database Schema

- `active_ingredients` - Unique active ingredient names
- `drugs` - Drug brands with pharmacological info
- `drug_ingredients` - Many-to-many link between drugs and ingredients
- `quiz_scores` - Historical quiz results

## API Endpoints

- `GET /api/drugs` - List all drugs with ingredients
- `POST /api/drugs` - Create drug
- `PUT /api/drugs/:id` - Update drug
- `DELETE /api/drugs/:id` - Delete drug
- `GET /api/active-ingredients` - List all ingredients
- `POST /api/active-ingredients` - Create ingredient
- `DELETE /api/active-ingredients/:id` - Delete ingredient
- `POST /api/quiz/session` - Start quiz session (mode: brand_to_ingredient | ingredient_to_brand)
- `POST /api/quiz/session/:id/answer` - Submit answer
- `GET /api/quiz/scores` - Get score history
- `POST /api/ai/drug-info` - AI drug info search

## AI Integration

Uses Replit AI Integrations OpenAI proxy (no API key required). The backend calls GPT-5.2 to auto-fill drug information when users tap "Search" while adding a drug.

## Development

- Run API: `pnpm --filter @workspace/api-server run dev`
- Run Expo: `pnpm --filter @workspace/pharma-quiz run dev`
- Push DB: `pnpm --filter @workspace/db run push`
- Codegen: `pnpm --filter @workspace/api-spec run codegen`
