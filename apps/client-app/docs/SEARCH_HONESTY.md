# Search honesty (keyword Smart Search — not AI)

Basic mobile search uses the shared bilingual **keyword ontology** on
`api.serrale.com` (`/api/public-directory/search` + `/search/suggest`). It is
**not** an LLM or AI ranking layer. UI copy should say **Smart Search** (or
**Sira guide** where that static guide appears), never “AI search”.

## Client behaviors (PR 3)

- Short suggest queries (< 2 chars) show a hint — never a silent empty panel.
- Search responses may include `appliedArea` + `residualQuery` when free text
  named an area (e.g. “electrician in Bole”); the providers screen shows a
  clearable area chip.
- Category list includes all ontology slugs (including Digital & Creative) so
  live counts can sum against active providers.

## Privacy for any future AI

Only **public profile text** may ever be sent to a model. Never phones, IDs,
OTP, contact history, or private customer data. See the web/backend doc
`docs/SEARCH_HONESTY.md` in the `serrale-2026` repo.
