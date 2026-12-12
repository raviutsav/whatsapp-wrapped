# WhatsApp TXT Parser (`src/parser`)

A deterministic, framework-agnostic TypeScript parser that converts exported WhatsApp `.txt` conversations into a normalized array of `ParsedMessage` objects alongside structured `ParseDiagnostics`.

It has zero React or DOM dependencies so it can run on the main thread or inside a Web Worker.

---

## Architecture

- **`types.ts`** — Normalized `ParsedMessage`, `ParseDiagnostics`, `ParserWarning`, and `ParseOptions` definitions.
- **`headerParser.ts`** — Multi-stage header tokenizer (Android & iOS envelopes, date/time token validation, sender/body splitting). Avoids relying on a single fragile regex for all export variants.
- **`dateResolver.ts`** — Two-pass locale-dependent date-order inference (`DMY`, `MDY`, `YMD`) with monotonicity tie-breaking and strict calendar validation.
- **`classifiers.ts`** — System event detection, media placeholder categorization, deleted-message detection, and invisible directional mark handling (`\u200E`, `\u200F`, `\u202A`–`\u202E`, `\uFEFF`).
- **`parseWhatsAppChat.ts`** — Main two-pass parser orchestrator that groups multiline messages, resolves timestamps, and emits diagnostics without silently discarding unrecognized lines.

---

## Supported Formats

### Platforms & Envelopes
- **Android**: `DD/MM/YYYY, HH:mm - Sender: Message` (comma or space between date and time, ` - ` separator).
- **iOS**: `[DD/MM/YYYY, HH:mm:ss] Sender: Message` (bracketed timestamp, supports `\u200E` directional marks and `\u202F` narrow no-break spaces).

### Dates & Timestamps
- Separators: `/`, `.`, `-` (e.g. `14/05/2024`, `14.05.2024`, `2024-05-14`).
- Years: 2-digit (`24`) and 4-digit (`2024`).
- Date orders: `DMY`, `MDY`, `YMD` (auto-detected across the full file in Pass 2, or explicitly overridden via `ParseOptions.dateOrder`).
- Times: 24-hour (`09:15`, `21:45:30`) and 12-hour (`9:15 AM`, `9:15 pm`, `9:15 p.m.`, `9:15 PM`).

### Message Types
- **User text**: Multiline messages, blank lines, emojis/ZWJ sequences, Unicode scripts, URLs, JSON, quotes, colons, and commas in sender names or bodies.
- **System events**: Encryption notices, group creation/subject/icon/description changes, participant add/remove/leave/join, missed calls, disappearing message changes (`kind: 'system'`, `sender: null`).
- **Media placeholders**: `<Media omitted>`, `image/video/audio/sticker/GIF/document/Contact card/Location omitted`, `<attached: filename>`, `filename (file attached)` (`contentType: 'media'`, `mediaCategory`).
- **Deleted placeholders**: `This message was deleted`, `You deleted this message` (`contentType: 'deleted'`).

---

## Known Limitations

1. **Localized System & Placeholder Strings**: System event templates and media/deleted placeholders currently target English WhatsApp exports. Non-English exports (e.g., Spanish/German/Hindi system notices) will fall back to `kind: 'system'` only if they lack `": "`, or may be classified as `text` if they contain `": "`.
2. **All-Ambiguous Date Exports**: If every date in a file has both day and month `<= 12` and chronological monotonicity is tied, the parser defaults to `fallbackDateOrder` (`'DMY'`) and emits an `AMBIGUOUS_DATE_FORMAT` warning. Callers can re-run with `options.dateOrder`.
3. **2-Digit Year Pivot**: Two-digit years `00`–`69` map to `2000`–`2069`, and `70`–`99` map to `1970`–`1999`.
4. **In-Memory Input**: The current API accepts a `string` (`rawInput`); very large exports (hundreds of MBs) should be streamed or chunked in a Web Worker in a future phase if memory limits are hit.
