# Semantic Search Lab

A minimal, fully in-browser semantic search / mini-RAG demo. No backend, no
API key, no vector database server — everything runs client-side using
[transformers.js](https://github.com/xenova/transformers.js) and an in-memory
array as the "vector store".

## Why this exists

This is a learning project to prove the core RAG retrieval loop end-to-end:

1. **Ambil dokumen** — user types/pastes their own sentences into the corpus
   (or loads 6 example sentences with one click).
2. **Ubah jadi embeddings** — each doc is embedded in the browser with
   `Xenova/all-MiniLM-L6-v2` (384-dim), via `lib/embeddings.ts`.
3. **Simpan di vector store** — kept as plain React state
   (`{ id, text, embedding }[]`) — a JS array *is* a valid vector store at
   this scale (5–10 docs). No pgvector/Pinecone needed to prove the concept.
4. **Query user di-embed** — same model, same function, `app/page.tsx`.
5. **Cari yang paling dekat** — `lib/similarity.ts` computes cosine
   similarity between the query vector and every doc vector, in plain
   JavaScript (no library).
6. **Lihat hasilnya** — results sorted by score, with a similarity bar and a
   "vector glyph" (barcode) rendering of the actual embedding values, so the
   numbers behind the magic are visible, not hidden.

Deliberately **not** included, per the "prove the concept" scope: recommendation
engine, model training, production ranking, or a real vector database. Those
are the obvious next steps once this loop feels intuitive — the ideas at the
bottom of this file sketch out what "leveling up" each piece looks like.

## Running it

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. On first embed, the browser downloads the
model (~30MB, cached by the browser afterward — no re-download on refresh).

## Deploying

Works as a static/SSR Next.js app on Vercel with zero configuration and zero
environment variables — push to GitHub, import into Vercel, done. The model
download happens in each visitor's browser, not on your server, so there's
no inference cost to you as the host.

## Questions worth answering yourself (this is the point of the exercise)

- Kenapa embedding lebih baik dari keyword search buat kasus ini? Coba cari
  dokumen yang **tidak** berbagi kata kunci dengan query tapi tetap relevan
  secara makna — lihat apakah similarity search menemukannya.
- Kapan pendekatan ini gagal? Coba query yang butuh menggabungkan info dari
  2+ dokumen sekaligus (multi-hop reasoning) — lihat kenapa top-1 similarity
  saja tidak cukup.
- Kenapa cosine similarity, bukan Euclidean (L2) distance? (Petunjuk: lihat
  `normalize: true` di `lib/embeddings.ts` — apa efeknya kalau dihapus?)

## Natural next steps (not built here, on purpose)

- Swap the in-memory array for Supabase + `pgvector` once corpus size grows
  past what fits comfortably in a browser tab.
- Feed the top-k results into an LLM call to generate a synthesized answer
  instead of just showing the raw matching sentences — that's the step that
  turns "semantic search" into "RAG."
- Chunk longer documents before embedding, since embedding models have a
  token limit and lose precision on very long inputs.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind v4
- `@xenova/transformers` — runs `Xenova/all-MiniLM-L6-v2` fully client-side
- No backend, no database, no API key
