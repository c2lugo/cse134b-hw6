const API_URL = "https://api.github.com/users/c2lugo";

class GitHubProfilePanel extends HTMLElement {
    static observedAttributes = ["compact"];

    connectedCallback() {
        if (this.rendered) return;
        this.rendered = true;

        const heading = document.createElement("h3");
        heading.textContent = "$ gh status — c2lugo";

        this.summaryEl = document.createElement("p");
        this.summaryEl.className = "summary";

        this.detailEl = document.createElement("p");
        this.detailEl.className = "detail";

        this.linkEl = document.createElement("a");
        this.linkEl.href = "https://github.com/c2lugo";
        this.linkEl.textContent = "Open GitHub Profile";

        const linkWrap = document.createElement("p");
        linkWrap.appendChild(this.linkEl);

        this.refreshBtn = document.createElement("button");
        this.refreshBtn.type = "button";
        this.refreshBtn.textContent = "Refresh stats";

        this.statusEl = document.createElement("p");
        this.statusEl.setAttribute("role", "status");

        // Replaces the static no-JS fallback markup once JavaScript runs
        this.replaceChildren(
            heading,
            this.summaryEl,
            this.detailEl,
            linkWrap,
            this.refreshBtn,
            this.statusEl
        );

        this.refreshBtn.addEventListener("click", () => this.loadProfile());

        this.applyCompact();
        this.loadProfile();
    }

    attributeChangedCallback(name) {
        if (name === "compact") this.applyCompact();
    }

    applyCompact() {
        if (!this.detailEl) return;
        this.detailEl.hidden = this.hasAttribute("compact");
    }

    async loadProfile() {
        this.refreshBtn.disabled = true;
        this.statusEl.textContent = "Loading live GitHub stats...";

        try {
            const response = await fetch(API_URL, { cache: "no-store" });

            // fetch() does not reject on HTTP 404/403/500 — check response.ok manually
            if (!response.ok) {
                throw new Error(`HTTP status ${response.status}`);
            }

            const data = await response.json();

            if (typeof data?.login !== "string" || typeof data?.public_repos !== "number") {
                throw new Error("Unexpected GitHub API response format.");
            }

            const updated = data.updated_at
                ? new Date(data.updated_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                  })
                : "Unknown";

            const details = [];
            if (typeof data.bio === "string" && data.bio.trim()) {
                details.push(data.bio.trim());
            }
            if (typeof data.location === "string" && data.location.trim()) {
                details.push(`Location: ${data.location.trim()}`);
            }
            details.push(`Last profile activity: ${updated}`);

            // Use textContent so remote API strings are never parsed as HTML
            this.summaryEl.textContent = `@${data.login} · ${data.public_repos} public repos · ${data.followers ?? 0} followers`;
            this.detailEl.textContent = details.join(" · ");

            if (typeof data.html_url === "string" && data.html_url.startsWith("https://github.com/")) {
                this.linkEl.href = data.html_url;
            }

            this.statusEl.textContent = "Live GitHub stats loaded.";
        } catch (error) {
            console.error("Could not load GitHub profile.", error);
            this.statusEl.textContent =
                "Couldn't load live GitHub stats. Check your connection and press Refresh stats to try again.";
        } finally {
            this.refreshBtn.disabled = false;
        }
    }
}

customElements.define("github-profile-panel", GitHubProfilePanel);

// Surrounding page control: toggles the observed "compact" attribute and saves preference
const STORAGE_KEY = "hw6-github-panel-mode";
const panel = document.querySelector("github-profile-panel");
const toggle = document.querySelector("#toggle-compact");

if (panel && toggle) {
    toggle.hidden = false;

    const syncButton = () => {
        const isCompact = panel.hasAttribute("compact");
        toggle.setAttribute("aria-pressed", String(isCompact));
        toggle.textContent = isCompact ? "Show details" : "Compact view";
    };

    const setMode = (mode) => {
        panel.toggleAttribute("compact", mode === "compact");
        syncButton();
    };

    let savedMode = "expanded";
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === "compact" || stored === "expanded") {
            savedMode = stored;
        }
    } catch (error) {
        console.warn("Could not read saved panel mode.", error);
    }
    setMode(savedMode);

    toggle.addEventListener("click", () => {
        const newMode = panel.hasAttribute("compact") ? "expanded" : "compact";
        setMode(newMode);

        try {
            localStorage.setItem(STORAGE_KEY, newMode);
        } catch (error) {
            console.warn("Could not save panel mode.", error);
        }
    });
}