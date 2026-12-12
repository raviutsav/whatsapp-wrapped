# Insights Engine (`src/insights`)

A deterministic, template-driven insights and awards engine that transforms `ChatStatistics` into concise, entertaining, non-judgmental Wrapped copy.

## Design Guarantees
- **Statistics-Only Input**: Accepts only `ChatStatistics` (`src/stats/types.ts`) and never inspects raw chat messages.
- **Zero External AI / Network Calls**: Runs 100% locally in-browser.
- **Deterministic Variations**: Selects among multiple phrasing templates using a numeric seed derived from observable statistics, avoiding repetitive copy while remaining reproducible.
- **Fact-Grounded & Non-Judgmental**: Reports observable patterns only—never infers emotions, relationship status, or psychological traits.
- **Graceful Degradation**: Skips categories with insufficient data and records them in `skippedCategories`.

---

## Example Output (Synthetic 3-Person Group Chat)

Generated from the 8-message group fixture in `src/test/insights.test.ts`:

- **Conversation Type**: `group`
- **Summary Headline**: `8 messages shared across 3 participants.`
- **Sample Insights**:
  - `volume`: *"You clocked 8 messages in total—an average of 2.67 on every day you chatted."*
  - `timing`: *"Weekend catch-ups drove 50% of the chat..."* (or peak hour `23:00–23:59`)
  - `emojis`: *"Words weren't enough—emojis did the heavy lifting with 4 used..."*
  - `lateNight`: *"Your conversations clearly don't follow office hours—50% of messages (4) happened between 23:00–04:59."*
  - `participants`: *"Alice led the group with 50% of all messages (4), followed by Bob at 37.5%."*
- **Sample Awards**:
  - **Top Contributor**: `Alice` (`4 msgs`)
  - **The Wordsmith**: `Alice`
  - **The Curious Mind**: `Bob` (`3 questions`)
  - **The Night Owl**: `Alice` / `Bob` (`2 late msgs`)
  - **The Visual Storyteller**: `Charlie` (`1 media`)
