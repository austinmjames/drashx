# DrashX

Collaborative Bible commentary. Each verse keeps its Hebrew or Greek, an English translation a project can edit, and notes with their own footnotes. A finished book is a 7 × 10 inch KDP hardcover.

Sign in, create a project, and invite people with Edit or View access. The plan for the reader and the PDF is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Scripts

```bash
npm test                 # check the committed texts, print rules, and reference parser
npm run import:texts -- --books all   # re-download every book and rewrite data/texts
npm run import:texts -- --load        # upsert the committed texts into Supabase
npm run test:schema      # apply the migrations to a local Postgres and check RLS
npm run build
```

`npm run import:texts` without `--books` still refreshes Genesis and Matthew and keeps the other committed books in the manifest. `--books all` imports every book in `scripts/catalog.ts`. `--refresh` ignores `data/cache`.

`--load` does not download. It upserts every book in `data/texts`, in batches of 200, then upserts `book_aliases` and the 54 parashah rows. Run it only where you mean to write scripture:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://fhgjpkyjwnxysijcwjwl.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key \
npm run import:texts -- --load
```

The reader at `/read/genesis/1` uses those rows when they exist. Until then it reads the committed JSON.

## Environment

Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. With those empty, the app still builds and shows that Supabase is not configured. `--load` also needs `SUPABASE_SERVICE_ROLE_KEY`, which stays off the client and off Vercel.

Text licenses and the Greek edition choice are recorded in `data/texts/NOTICE.md`.
