# FileSure Company Search

A responsive client-side directory for the 600 fictional records supplied with the FileSure take-home assignment. No backend, login, API key or database is required.

## Run locally
Requires Node.js 20+ and npm.

```sh
npm ci
npm run dev
```

Open the URL printed in the terminal. To build and preview:
```sh
npm test
npm run build
npm run preview
```

## Architecture
- **React + Vite:** state, UI, static production build.
- **Papa Parse:** reads the original CSV from `public/companies.csv` and validates the seven columns.
- **Search engine (`src/search.js`):** creates an index of normalized words from each current and former name. Fuse.js provides candidate fuzzy word matches; an edit-distance check makes matching stricter and supports adjacent letter swaps. Exact full name and core name outrank substring, token and typo matches. Shorter query words use prefix matching; unrelated words must all fail or match the same indexed name.
- **CIN path:** case and whitespace-insensitive exact company number takes precedence and returns only its own record. Partial matches and one-edit near matches are available when no exact number exists. A number match is never presented as verified if it is fuzzy.
- **Filters:** state and status combine with AND and are derived from the CSV. Duplicate names remain distinct by unique company number.
- **Display:** 12 records per page, responsive cards, all supplied fields. Date and capital are formatted for readability. Search is limited to 160 trimmed characters; blank input browses the entire directory. Results are never silently truncated.
- **Trade-offs:** 600 small records fit easily in browser memory. Avoided server/database complexity; for a much larger directory, move indexing and pagination to the server. The fuzzy matching uses heuristics, not a guarantee of every possible typo.

## Examples
| Input | Expected |
| --- | --- |
| Chandika Textiles | Five near-twins, distinct CINs and details |
| Chandika Txtiles | Similar results, closest core name first |
| Chandkia Textiles | Adjacent letter swap |
| Everline Foods | Quillon Agro India Private Limited via its former name |
| Everlne Foods | Former-name typo |
| U63241UP2023PTC100000 | Exactly one record |
| U63241UP2023PTC100001 | Similar company number |
| zzzzzzzz | Helpful empty state |
| Blank | All 600 records, alphabetically |
| 161+ characters | Request to shorten search |

## Tests
`npm test` runs automated Node tests, including checks of all 600 exact CINs and all current full names, every populated former name, filters, near twins, typos and invalid input.

Optional browser checks: install Chromium with `npx playwright install chromium`, start `npm run preview -- --host 127.0.0.1 --port 4173` in one terminal, then in another run `node tests/browser.mjs`. Optionally set CHROMIUM_PATH if using a system browser. Browser checks are provided but could not be completed in the development shell because its Chromium binary was missing. Screenshots go to the parent directory.

## Deploy to Vercel
1. Create a public GitHub repository, upload/push the project contents including the original CSV and lockfile.
2. Import it into Vercel as a Vite project.
3. Build command: `npm run build`; output directory: `dist`; install command: `npm ci`.
4. Deploy and test the public URL in a signed-out browser. No environment variables needed.

## Before submission
- Export each actual AI chat as unedited Markdown into `ai-chats/`. Add the share links as requested.
- Check the deployed URL and public GitHub repository.
- Record the screen + camera walkthrough in your own words (about 5 minutes; maximum 10).
- Submit the live link, repository, AI chats and video using the assignment form.

## Version 2: Search and comparison

- Search recognizes initials (CTPL), missing spaces (ChandikaTextiles), and conservative phonetic variants (Kavria Trading). Exact CIN and name matching still take precedence; approximate matches are identified as such.
- Autocomplete displays up to six ranked company suggestions with state and CIN to distinguish duplicate names. Arrow keys move selection, Enter chooses the specific CIN, Escape dismisses suggestions.
- Select two or three companies from any results page to compare all registration fields. The comparison modal highlights differences and can hide identical fields.
- Literal match highlighting, removable state/status chips, and optional sorting by name, incorporation date or paid-up capital improve discovery.
- Search caches word-match calculations for up to 256 query tokens. Unit tests cover the original functionality and the new matching strategies.

Comparison selections persist across searches and page reloads in the same browser. Phonetic matching uses a limited heuristic, not language-specific pronunciation dictionaries.


## Version 3: Shareable searches and company links

- Query, state, status, sort and pagination are encoded as URL parameters (default values are omitted). Browser Back/Forward and refresh restore the view. Typing groups consecutive edits in one history entry.
- Company detail links use `?company=<CIN>` on the root page. This works directly on static hosts without SPA rewrites, and the detail view includes a canonical copyable link. Search context is preserved when opening a result.
- Comparison selections and six recent searches are saved in local browser storage; no backend or cross-device synchronization is required. Recent queries are recorded after a short typing pause or on explicit selection/submission.
- Filter counts reflect current search results and the other active facet. Counts are computed before pagination and sorting. A blank search uses alphabetical ordering under the Name A–Z label.
- Copy feedback clears after 2.5 seconds. The header no longer contains the sample-data indicator; the footer retains the fictional-data disclosure.
