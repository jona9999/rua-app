# R.U.A. — Rede Urbana de Ação (anotações antigas do protótipo)

## Project Overview

Plataforma comunitária brasileira da R.U.A. — Rede Urbana de Ação, criada por Jon (@jonqls), com base em Souto Soares (BA), featuring a dark glassmorphic UI, a post feed with two types (Denúncia/complaints and Venda/marketplace), an interactive Leaflet map for geotagging, a points-based leaderboard, and category filtering.

## Tech Stack

- **Frontend**: React 18 + Vite + TypeScript
- **Backend**: Express (Node.js / TypeScript)
- **State/Data**: TanStack Query v5 (no dedicated DB — in-memory storage)
- **Routing**: Wouter
- **Forms**: React Hook Form + Zod + shadcn/ui Form
- **Maps**: Leaflet 1.9.4 via CDN (`window.L`), `react-leaflet@4.2.1` installed
- **UI**: shadcn/ui + Tailwind CSS
- **Icons**: lucide-react

## Project Structure

```
/
├── client/
│   ├── index.html           # Includes Leaflet CDN CSS + JS
│   └── src/
│       ├── App.tsx          # Root component with QueryClientProvider + Router
│       ├── index.css        # Dark navy R.U.A. theme (HSL variables)
│       ├── pages/
│       │   └── Home.tsx     # Main feed page (stats, filters, post list)
│       └── components/
│           ├── LocationMap.tsx       # Leaflet map component (window.L CDN)
│           ├── PostCard.tsx          # Expandable post card with type/category badges
│           ├── CreatePostDialog.tsx  # Dialog form with map picker
│           └── Leaderboard.tsx       # Points ranking sidebar card
├── server/
│   ├── index.ts             # Express server entry point
│   ├── routes.ts            # GET /api/posts, POST /api/posts, GET /api/ranking
│   └── storage.ts           # MemStorage with 5 seed posts
└── shared/
    └── schema.ts            # Drizzle/Zod types for Post, User, RankingEntry
```

## Features

### Post Types
- **Denúncia** (complaint): Red/destructive styling, 15 points
- **Venda** (marketplace): Emerald/green styling, 10 points

### Categories
- Denúncia: buraco, iluminação, saneamento, trânsito, outro
- Venda: esporte, eletrodoméstico, eletrônico, móveis, outro

### Post Feed
- Filter by type (Todos / Denúncias / Marketplace)
- Expandable cards with author avatar initials, time-ago, category badges
- "Localizado" indicator for geotagged posts

### Map Integration
- Leaflet 1.9.4 loaded via CDN (window.L)
- Optional location picker in Create Post dialog (click to place marker)
- Dark tile filter applied via CSS

### Leaderboard
- Top 10 users by points
- Crown/Trophy icons for top 3 positions
- Shows post count per user

## Design System

- Background: `hsl(218, 67%, 6%)` — deep navy
- Primary: `hsl(199, 92%, 59%)` — sky blue (#38bdf8)
- Glass cards: semi-transparent with `backdrop-filter: blur`
- Custom dark scrollbar
- Always-dark (no light mode toggle)

## Running the App

The "Start application" workflow runs `npm run dev` which starts both the Express server (port 5000) and the Vite dev server together.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/posts | All posts (sorted newest first) |
| GET | /api/posts?type=denuncia | Filtered by type |
| POST | /api/posts | Create a new post |
| GET | /api/ranking | Top 10 leaderboard |

## Storage

Uses in-memory `MemStorage` (no PostgreSQL needed for MVP). Seeded with 5 example posts from different community members. Data resets on server restart.
