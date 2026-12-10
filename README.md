# Carlos Lugo — Portfolio (CSE 134B HW6)

- **Repository:** https://github.com/c2lugo/cse134b-hw6
- **Deployed Site:** https://c2lugo.netlify.app/

## Build and Preview Instructions

- Built and tested with Node.js v22.19.0 (Node 22.19.0).
- **Tested Node Version:** `v22.19.0`
- **Generated Output Folder:** `_site`

```bash
npm install
npm run build
npm start
```

- `npm run build` runs Eleventy (`eleventy`) and writes the static site to `_site/`.
- `npm start` runs Eleventy's local dev/preview server (`eleventy --serve`) at `http://localhost:8080/`.

## Rebuild Checks

- **Part 1 (Shared Layout):** `src/_includes/base.njk` and `src/_includes/footer.njk` define the shared `<head>`, `<header>`/`<nav>`, theme toggle, and `<footer>`. Editing either file and running `npm run build` updates all pages that use `layout: base.njk`:
  - https://c2lugo.netlify.app/
  - https://c2lugo.netlify.app/projects/
  - https://c2lugo.netlify.app/resume/
  - https://c2lugo.netlify.app/contact/
- **Part 2 (Structured Collection):** `src/_data/projects.json` is the single source of truth for both the collection index (`src/projects.njk`) and individual detail pages (`src/project-detail.njk`). Adding the third entry (`web-analytics-platform`) to `projects.json` and rebuilding automatically updated the index and generated its detail page:
  - Index: https://c2lugo.netlify.app/projects/
  - New detail page: https://c2lugo.netlify.app/projects/web-analytics-platform/
- **Part 3 (Web Component):** `<github-profile-panel>` (`src/github-panel.js`, `src/github-panel.css`) is integrated on https://c2lugo.netlify.app/projects/. It fetches live GitHub profile data, supports a keyboard-accessible `Compact view / Show details` toggle persisted in `localStorage`, handles network/HTTP errors with retry, and degrades to a static GitHub link when JavaScript is disabled.


---

## Portfolio Walkthrough

### 1. Visitor Task and Design Decisions
- **Audience & Task:** This website is built for tech recruiters and hiring managers evaluating my resume and skills. A primary task is looking at my technical projects and checking my current GitHub activity.
- **Visitor Flow:** Starting at `https://c2lugo.netlify.app/`, a visitor clicks **Projects** in the top navigation bar to reach `https://c2lugo.netlify.app/projects/`. From there, they can open any project detail page (such as `https://c2lugo.netlify.app/projects/ipv4-router/`), use the **Compact view / Show details** button to adjust the live GitHub panel, or click **Refresh stats** and **Open GitHub Profile**.
- **Web Component Placement & Value:** `<github-profile-panel>` is placed on `/projects/` right below the project cards because that is where a anyone evaluating my code naturally looks for proof of active GitHub work without leaving the page.
- **Source Files:**
  - Shared layout: `src/_includes/base.njk` and `src/_includes/footer.njk`
  - Page content & collection: `src/index.njk`, `src/projects.njk`, `src/project-detail.njk`, `src/resume.njk`, `src/contact.njk`, and `src/_data/projects.json`
  - Web Component: `src/github-panel.js` and `src/github-panel.css`
- **Build Time vs. Browser Runtime:** At **build time**, Eleventy reads `src/_data/projects.json` and the `.njk` templates, injects the shared layout, copies static assets (`portfolio.css`, `theme.js`, `form.js`, `github-panel.js`, `github-panel.css`), and outputs static HTML files into `_site/`. At **runtime in the browser**, `theme.js` reads `localStorage` to apply the theme, and `github-panel.js` registers `<github-profile-panel>`, replaces the static fallback markup via `connectedCallback()`, restores the saved compact/expanded mode from `localStorage`, and executes a `fetch()` request to `https://api.github.com/users/c2lugo`.

### 2. Testing and Failure Recovery
- **Normal Use:** On `https://c2lugo.netlify.app/projects/`, `<github-profile-panel>` initially displays `Loading live GitHub stats...` in its `role="status"` region while disabling the `Refresh stats` button. Once the API responds, it renders my handle, public repo count, contributions graph, follower count, and profile details using `textContent`, updates the status to `Live GitHub stats loaded.`, and re-enables the button in the `finally` block.
- **Blocked Request & Retry:** Using Chrome DevTools Network tab to block `https://api.github.com/users/c2lugo` and clicking `Refresh stats`, `fetch()` rejects, the `catch` block in `src/github-panel.js` (`loadProfile()`) displays `"Couldn't load live GitHub stats. Check your connection and press Refresh stats to try again."`, and `finally` re-enables the button. After unblocking the URL and clicking `Refresh stats`, the component fetches and renders live data without a page reload.
- **JavaScript Disabled:** With JavaScript disabled in DevTools, all static HTML pages, navigation links, project cards, and detail pages (`/projects/ipv4-router/`, etc.) remain fully readable and navigable. On `/projects/`, the `#toggle-compact` button stays `hidden` (so visitors do not see a broken control), and the static fallback inside `<github-profile-panel>` in `src/projects.njk` displays a message with a working `<a href="https://github.com/c2lugo">View my GitHub profile directly</a>` link.

### 3. Technical Explanation — Option B: Fetch and Error Handling
`fetch()` only rejects its Promise on **network-level failures** (such as being offline, DNS errors, or blocked requests). An HTTP `404` or `500` is still a completed HTTP response from the server, so `fetch()` resolves normally with `response.ok` set to `false`—it does not jump to `catch`.

In `src/github-panel.js` inside `loadProfile()`, I explicitly check `if (!response.ok)` right after `await fetch(...)` and throw `new Error(\`HTTP status ${response.status}\`)`. Throwing that error transfers control to the `catch` block, which logs the error and updates `this.statusEl.textContent` with a clear retry message while the `finally` block re-enables the `Refresh stats` button.

### 4. Respond to a Changed Requirement — Option A: The API Is Frequently Unavailable
- **Design Decision & Technical Approach:** To keep `/projects/` useful during GitHub API outages or rate limits, I would add a stale-while-revalidate cache in `src/github-panel.js` using `localStorage`. Whenever `loadProfile()` succeeds, it would store the validated JSON payload alongside a `fetchedAt` timestamp under a key like `hw6-github-profile-cache`. If a subsequent `fetch()` fails (or returns `!response.ok`), the `catch` block would check for a valid cached entry: if present, it would render the cached stats and display a clear status message such as `"Showing cached stats from [date] — live refresh failed. Press Refresh stats to retry."` If no cache exists, it would show the existing error message and direct GitHub link.
- **Tradeoff:** Visitors may briefly see slightly outdated repo or follower counts during an outage, and `localStorage` adds a small amount of state-validation complexity (handling corrupted JSON or blocked storage).
- **How to Test:** Load `/projects/` once with a working connection to populate `localStorage`, block `https://api.github.com/users/c2lugo` in DevTools Network tab, reload the page, and verify that cached stats appear with the "cached / live refresh failed" notice and that clicking `Refresh stats` after unblocking updates the timestamp to live data.

### 5. AI Code Review
### 5. AI Code Review (Maintainability)
- **Excerpt Reviewed:** `src/_includes/base.njk`
- **Tool & Prompt:** Used Gemini with the HW6 maintainability review prompt to evaluate the shared Nunjucks layout.

![AI maintainability review of base.njk](images/image1.png) 
![AI maintainability review of base.njk](images/image2.png) 
![AI maintainability review of base.njk](images/image2.png) 


- **Evaluation:** I would reject this suggestion for now and revisit it only if the site grows. Moving the navigation into `src/_data/navigation.json` with an explicit `matchPrefix` flag is a solid pattern for a larger site or if `footer.njk` duplicated the same links, but right now this portfolio only has four top-level links in one shared layout (`base.njk`). Keeping them directly in `base.njk` avoids an extra data file and loop indirection, making the template easier to read and edit at a glance.