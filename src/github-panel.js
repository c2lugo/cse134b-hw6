const PROFILE_API_URL = "https://api.github.com/users/c2lugo";
const CONTRIB_API_URL = "https://github-contributions-api.jogruber.de/v4/c2lugo?y=last";

class GitHubProfilePanel extends HTMLElement {
    static observedAttributes = ["compact"];

    connectedCallback() {
        if (this.rendered) return;
        this.rendered = true;
        this.contributions = [];

        const heading = document.createElement("h3");
        heading.textContent = "$ gh status — c2lugo";

        this.summaryEl = document.createElement("p");
        this.summaryEl.className = "summary";

        this.detailEl = document.createElement("p");
        this.detailEl.className = "detail";

        this.graphWrap = document.createElement("div");
        this.graphWrap.className = "contrib-wrap";

        this.graphGrid = document.createElement("div");
        this.graphGrid.className = "contrib-grid";
        this.graphGrid.setAttribute("role", "img");
        this.graphGrid.setAttribute("aria-label", "GitHub contribution graph");
        this.graphWrap.appendChild(this.graphGrid);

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

        this.replaceChildren(
            heading,
            this.summaryEl,
            this.detailEl,
            this.graphWrap,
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
        if (this.contributions.length > 0) {
            this.renderGraph();
        }
    }

    renderGraph() {
        const isCompact = this.hasAttribute("compact");
        let days = isCompact ? this.contributions.slice(-119) : this.contributions;

        // Trim leading days so the graph always starts cleanly on a Sunday
        const firstSunday = days.findIndex(
            (d) => typeof d.date === "string" && new Date(`${d.date}T00:00:00`).getDay() === 0
        );
        if (firstSunday > 0) {
            days = days.slice(firstSunday);
        }

        const fragment = document.createDocumentFragment();
        for (const day of days) {
            const cell = document.createElement("span");
            const level = Math.min(4, Math.max(0, Number(day.level) || 0));
            const count = Number(day.count) || 0;
            const label = `${count} ${count === 1 ? "contribution" : "contributions"} on ${day.date}`;

            cell.className = "contrib-cell";
            cell.dataset.level = String(level);
            cell.title = label;
            fragment.appendChild(cell);
        }

        this.graphGrid.replaceChildren(fragment);

        // Update or create the footer legend once
        if (!this.graphMeta) {
            this.graphMeta = document.createElement("div");
            this.graphMeta.className = "contrib-meta";

            this.rangeLabel = document.createElement("span");
            const legend = document.createElement("span");
            legend.className = "contrib-legend";
            legend.append("Less ");
            for (let lvl = 0; lvl <= 4; lvl++) {
                const swatch = document.createElement("span");
                swatch.className = "contrib-cell";
                swatch.dataset.level = String(lvl);
                swatch.setAttribute("aria-hidden", "true");
                legend.appendChild(swatch);
            }
            legend.append(" More");

            this.graphMeta.append(this.rangeLabel, legend);
            this.graphWrap.appendChild(this.graphMeta);
        }

        this.rangeLabel.textContent = isCompact ? "Last ~16 weeks" : "Last 12 months";
    }

    async loadProfile() {
        this.refreshBtn.disabled = true;
        this.statusEl.textContent = "Loading live GitHub stats...";

        try {
            const [profileRes, contribRes] = await Promise.all([
                fetch(PROFILE_API_URL, { cache: "no-store" }),
                fetch(CONTRIB_API_URL),
            ]);

            if (!profileRes.ok) {
                throw new Error(`Profile HTTP status ${profileRes.status}`);
            }
            if (!contribRes.ok) {
                throw new Error(`Contributions HTTP status ${contribRes.status}`);
            }

            const [profileData, contribData] = await Promise.all([
                profileRes.json(),
                contribRes.json(),
            ]);

            if (typeof profileData?.login !== "string" || typeof profileData?.public_repos !== "number") {
                throw new Error("Unexpected GitHub profile response format.");
            }
            if (!Array.isArray(contribData?.contributions)) {
                throw new Error("Unexpected GitHub contributions response format.");
            }

            const totalContribs =
                typeof contribData.total?.lastYear === "number"
                    ? contribData.total.lastYear
                    : contribData.contributions.reduce((sum, d) => sum + (Number(d.count) || 0), 0);

            const updated = profileData.updated_at
                ? new Date(profileData.updated_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                  })
                : "Unknown";

            const details = [];
            if (typeof profileData.bio === "string" && profileData.bio.trim()) {
                details.push(profileData.bio.trim());
            }
            if (typeof profileData.location === "string" && profileData.location.trim()) {
                details.push(`Location: ${profileData.location.trim()}`);
            }
            details.push(`Last profile activity: ${updated}`);

            this.summaryEl.textContent = `@${profileData.login} · ${totalContribs} contributions (last year) · ${profileData.public_repos} public repos`;
            this.detailEl.textContent = details.join(" · ");

            if (typeof profileData.html_url === "string" && profileData.html_url.startsWith("https://github.com/")) {
                this.linkEl.href = profileData.html_url;
            }

            this.contributions = contribData.contributions;
            this.graphGrid.setAttribute(
                "aria-label",
                `${totalContribs} GitHub contributions in the last year`
            );
            this.renderGraph();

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