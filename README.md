# DrashX

Collaborative Bible commentary. Each verse keeps its Hebrew or Greek, an English translation a project can edit, and notes with their own footnotes. A finished book is a 7 × 10 inch KDP hardcover.

Sign in, create a project, and invite people with Edit or View access. The plan for the reader and the PDF is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Scripts

```bash
npm test                 # check the committed Genesis and Matthew texts
npm run import:texts     # re-download those two books and rewrite data/texts
npm run import:texts -- --load   # also upsert them into Supabase
npm run test:schema      # apply the migration to a local Postgres and check RLS
npm run build
```

`npm run import:texts -- --books Gen,Matt` is the default. `--books all` imports every book in `scripts/catalog.ts`. `--refresh` ignores `data/cache`.

## Environment

Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. With those empty, the app still builds and shows that Supabase is not configured. `--load` also needs `SUPABASE_SERVICE_ROLE_KEY`, which stays off the client and off Vercel.

Text licenses and the Greek edition choice are recorded in `data/texts/NOTICE.md`.
