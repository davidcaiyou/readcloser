# ReadCloser privacy policy

[简体中文](privacy-zh.md)

ReadCloser is a local EPUB reader and Codex plugin. **Importing a book processes it on your computer. Selecting a sentence can send that passage to OpenAI for live help.** To read without live requests, start the reader with `--offline`.

## What the reader stores

The browser sends your chosen EPUB to a local Python service on `127.0.0.1` (default port `18746`) to extract text. Import does not send the EPUB to the developer or to OpenAI.

- **Browser storage.** IndexedDB and localStorage hold extracted text, book and chapter information, reading position, and language and display preferences. The book identifier includes the file name, size and modification time. Storage is specific to the browser profile and local address, including the port.
- **Vocabulary.** Looking up a word records it automatically, even without starring it or receiving an answer. The SQLite file `vocabulary.db` stores words, headwords, example sentences, available definitions, languages, book identifiers, titles, chapters, positions, lookup counts, update times and favorites. These support review and returning to a passage. Unstarring a word keeps its history.
- **Copies.** The default data folder is `~/Documents/英文阅读助手/`. You can choose another with `--data-dir`. The reader attempts a daily snapshot in `backups/` after the first lookup or favorite change of the day. It also backs up the older single-language database before migration. Snapshots may omit later changes. Exporting creates Markdown or CSV files with favorites and examples in `exports/`.

Changing ports does not isolate the vocabulary database. Anyone with access to the browser profile, local service or files may be able to read these records. The local service has no separate user login. The reader adds no encryption to stored files. Device backup or folder sync, such as iCloud Drive, may copy them elsewhere.

## Live help and other services

When live help is available, selecting a sentence can automatically request grouping. Looking up a word, choosing another explanation or asking a question can also trigger a request. For responses not served from presets or cache, the reader uses your signed-in Codex CLI to send OpenAI the task and these details:

- The selected sentence and up to one neighboring sentence on each side.
- Any selected word or question, the reading and explanation languages, difficulty level and definition preference.
- For Context only, the book title, author, chapter heading and chapter number, when available.

The reader does not attach the whole EPUB, its file path or your vocabulary database. Avoid live help for material you do not want to share. Hiding the panel does not cancel a request. Codex uses your account and usage allowance. Text you enter directly into Codex chat is also handled by that service. Review [OpenAI’s privacy policy](https://openai.com/policies/privacy-policy/) and your account or workspace settings for how OpenAI handles data. ReadCloser does not control OpenAI’s retention or independently delete its records.

The reader has no developer-operated analytics or advertising service. Its local HTTP server normally logs request paths, times, client addresses and response codes to the terminal, skipping routine pronunciation queries. It does not normally log request bodies. Terminal history, diagnostic logs and Codex records may persist separately.

## Your controls

- **Offline reading.** From a source checkout, run `python3 -B plugin/reader.py --offline` and open the address printed by that process. If an online reader is already running, stop it first or add `--port 18747` and use that address. Offline mode disables live requests from this reader instance. It still stores local reading and lookup data.
- **Clear memory.** Stop the local service to clear its in-memory cache of up to 256 help requests and answers. Close the reader tabs to clear the displayed session.
- **Remove local data.** Clear site data for each reader address in each browser profile to remove the bookshelf, progress and preferences. This leaves the original EPUB and vocabulary files intact. To remove vocabulary records, stop all reader instances using that folder and delete `vocabulary.db` and its associated SQLite sidecar files, if present. Separately remove any backups, exports and synced copies you no longer want. Local files have no automatic expiry. Uninstalling the plugin alone does not clear them.

## Contact

For general privacy questions, use [ReadCloser’s GitHub issues](https://github.com/davidcaiyou/readcloser/issues). Treat posts as public. Do not include personal information, book excerpts, database files, access tokens or unredacted logs.
