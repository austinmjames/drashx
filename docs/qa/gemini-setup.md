# Gemini setup (#536)

Prepared and switched off. The first version only reads one issue and writes a suggestion to the workflow's own summary page. It cannot comment, push, approve or merge.

## Turn it on

1. In Google AI Studio, delete the old key and create a new one on the free tier with billing off.
2. On GitHub: **Settings → Secrets and variables → Actions → Secrets → New repository secret**. Name `GEMINI_API_KEY`, paste the key, save. Never paste it in a chat, issue or file.
3. In the same place, **Variables → New repository variable**. Name `GEMINI_ENABLED`, value `true`.
4. After this file is on `main`: **Actions → Gemini issue triage → Run workflow**, and enter the number of a small test issue.

To stop it, delete the variable.

## Choices

- It uses Google's official `@google/gemini-cli` package at 0.74.1, with its checksum checked, instead of the `run-gemini-cli` action. The action's exact commit could not be verified from the work session, and an unverified commit should not receive a key.
- Free-tier prompts may be used by Google to improve its products. Only issue text and repository files are sent, but this repository's code is included. Check Google's current terms first.
- Not included: replying to `@gemini-cli` comments, pull request review, and automatic approval. Each needs write access, so add them only after this step works.
