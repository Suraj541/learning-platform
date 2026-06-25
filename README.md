# Learning Path Lab

A GitHub Pages-compatible static learning platform that helps users explore any topic from beginner to advanced level in simple terms. The app runs entirely in the browser with lightweight multi-agent style orchestration, legal/public web resource discovery, and ASCII diagrams.

## Features

- Topic input that generates Beginner, Intermediate, and Advanced learning paths.
- Rule-based frontend agents:
  - Planner Agent: breaks a topic into levels and subtopics.
  - Research Agent: queries configured legal/public providers.
  - Explainer Agent: writes simple explanations, key points, and next steps.
  - Verifier Agent: checks for empty sections and removes duplicate resources.
  - Diagram Agent: renders ASCII diagrams in `<pre>` blocks.
- Search panel for Books, Videos, Papers/Documents, and Web resources.
- Provider abstraction in `app.js` with public endpoints and link-template fallbacks.
- Responsive static UI with loading, error, agent log, tabs, and resource cards.

## File structure

```text
.
+-- index.html
+-- styles.css
+-- app.js
+-- README.md
```

The implementation is intentionally simple. If the project grows, the agent and provider objects in `app.js` can be moved into `src/agents/*.js` and `src/providers/*.js`.

## Run locally

Because this is a static app, you can open `index.html` directly in a browser.

For a local web server:

```bash
python3 -m http.server 8080
```

Then open:

```text
http://localhost:8080
```

## Deploy to GitHub Pages

1. Commit and push these files to your repository.
2. In GitHub, open `Settings` -> `Pages`.
3. Under `Build and deployment`, choose `Deploy from a branch`.
4. Select the branch you want to publish, usually `main`.
5. Select the root folder `/`.
6. Save. GitHub will publish the static site after the Pages workflow completes.

No backend, build step, database, or server-side runtime is required.

## Configure providers and APIs

The app works without API keys using public endpoints and legal search-result links.

Current providers:

- Open Library API for book catalog results.
- Wikipedia API for web overview pages.
- arXiv search link for papers/documents.
- YouTube search link for videos.
- Google Scholar and official documentation search links.
- Optional Google Programmable Search API.
- Optional YouTube Data API.

Optional keys are configured in `app.js`:

```js
const CONFIG = {
  googleProgrammableSearch: {
    apiKey: "",
    cx: ""
  },
  youtubeApiKey: ""
};
```

Keep keys restricted in the provider dashboards if you expose them in a static site. For production use with private secrets, place API calls behind a serverless function or backend proxy instead of publishing secret keys in browser JavaScript.

## Safety and usage policy

This project is for legal learning and research discovery only.

- It links to source pages, official documentation, public catalogs, open scholarly search pages, and lawful platforms.
- It does not provide or promote unauthorized direct downloads of copyrighted books, videos, files, or documents.
- It does not search Telegram or piracy-oriented sources for copyrighted material.
- Users should follow each source site's terms, copyright rules, and license requirements.

## Pull request summary

Suggested PR description:

```text
## What changed
- Added a GitHub Pages-compatible static learning platform.
- Implemented browser-only multi-agent style orchestration for planning, research, explanation, verification, and ASCII diagrams.
- Added legal/public resource discovery across books, videos, papers/documents, and web sources.
- Documented deployment, provider configuration, and legal-content safety policy.

## How to run
- Open index.html directly, or run `python3 -m http.server 8080` and visit http://localhost:8080.

## Safety
- Results link to source pages and lawful platforms only.
- No unauthorized direct download or piracy features are included.
```
