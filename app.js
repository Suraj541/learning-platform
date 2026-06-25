const CONFIG = {
  googleProgrammableSearch: {
    apiKey: "",
    cx: ""
  },
  youtubeApiKey: ""
};

const state = {
  activeLevel: "beginner",
  currentPath: null,
  lastResources: []
};

const levelNames = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced"
};

const stopWords = new Set([
  "a", "an", "and", "are", "as", "at", "for", "from", "how", "in", "into", "is", "learn", "of", "on", "or", "the", "to", "with"
]);

const els = {
  topicForm: document.querySelector("#topicForm"),
  topicInput: document.querySelector("#topicInput"),
  pathTitle: document.querySelector("#pathTitle"),
  statusPill: document.querySelector("#statusPill"),
  learningCards: document.querySelector("#learningCards"),
  levelTemplate: document.querySelector("#levelTemplate"),
  tabs: Array.from(document.querySelectorAll(".tab")),
  agentLog: document.querySelector("#agentLog"),
  clearLogButton: document.querySelector("#clearLogButton"),
  searchForm: document.querySelector("#searchForm"),
  searchInput: document.querySelector("#searchInput"),
  searchState: document.querySelector("#searchState"),
  resourceResults: document.querySelector("#resourceResults")
};

const ProviderRegistry = {
  providers: [
    {
      id: "open-library",
      label: "Open Library",
      categories: ["books"],
      async search(query) {
        const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=6`;
        const response = await fetch(url);
        if (!response.ok) throw new Error("Open Library request failed");
        const data = await response.json();
        return (data.docs || []).slice(0, 6).map((book) => ({
          title: book.title,
          url: `https://openlibrary.org${book.key}`,
          source: "Open Library",
          category: "Books",
          description: [book.author_name?.slice(0, 2).join(", "), book.first_publish_year].filter(Boolean).join(" - ") || "Public catalog entry.",
          legalNote: "Catalog/source page"
        }));
      }
    },
    {
      id: "wikipedia",
      label: "Wikipedia",
      categories: ["web"],
      async search(query) {
        const params = new URLSearchParams({
          action: "query",
          generator: "search",
          gsrsearch: query,
          gsrlimit: "6",
          prop: "extracts|info",
          exintro: "1",
          explaintext: "1",
          inprop: "url",
          origin: "*",
          format: "json"
        });
        const response = await fetch(`https://en.wikipedia.org/w/api.php?${params.toString()}`);
        if (!response.ok) throw new Error("Wikipedia request failed");
        const data = await response.json();
        return Object.values(data.query?.pages || {}).map((page) => ({
          title: page.title,
          url: page.fullurl,
          source: "Wikipedia",
          category: "Web",
          description: truncate(page.extract || "Encyclopedic overview.", 170),
          legalNote: "Source page"
        }));
      }
    },
    {
      id: "arxiv",
      label: "arXiv",
      categories: ["papers"],
      async search(query) {
        return [{
          title: `Search arXiv for "${query}"`,
          url: `https://arxiv.org/search/?query=${encodeURIComponent(query)}&searchtype=all&abstracts=show&order=-announced_date_first&size=50`,
          source: "arXiv",
          category: "Papers/Documents",
          description: "Open scholarly preprint search results for papers and technical documents.",
          legalNote: "Search results page"
        }];
      }
    },
    {
      id: "youtube",
      label: "YouTube",
      categories: ["videos"],
      async search(query) {
        if (CONFIG.youtubeApiKey) {
          const params = new URLSearchParams({
            part: "snippet",
            maxResults: "6",
            q: query,
            type: "video",
            key: CONFIG.youtubeApiKey
          });
          const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
          if (!response.ok) throw new Error("YouTube request failed");
          const data = await response.json();
          return (data.items || []).map((item) => ({
            title: item.snippet.title,
            url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
            source: "YouTube",
            category: "Videos",
            description: truncate(item.snippet.description || `Video by ${item.snippet.channelTitle}.`, 170),
            legalNote: "Platform page"
          }));
        }

        return [{
          title: `Search YouTube for "${query}"`,
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${query} tutorial`)}`,
          source: "YouTube",
          category: "Videos",
          description: "A legal platform search link. Configure an API key in app.js for inline video results.",
          legalNote: "Search results page"
        }];
      }
    },
    {
      id: "official-docs",
      label: "Official docs",
      categories: ["papers", "web"],
      async search(query) {
        const encoded = encodeURIComponent(`${query} official documentation`);
        return [
          {
            title: `Official documentation search for "${query}"`,
            url: `https://www.google.com/search?q=${encoded}`,
            source: "Official docs search",
            category: "Web",
            description: "Use this search to prioritize official project, university, government, or standards pages.",
            legalNote: "Search results page"
          },
          {
            title: `Google Scholar search for "${query}"`,
            url: `https://scholar.google.com/scholar?q=${encodeURIComponent(query)}`,
            source: "Google Scholar",
            category: "Papers/Documents",
            description: "Scholar search page for papers and citations from academic sources.",
            legalNote: "Search results page"
          }
        ];
      }
    },
    {
      id: "google-cse",
      label: "Google Programmable Search",
      categories: ["web"],
      async search(query) {
        if (!CONFIG.googleProgrammableSearch.apiKey || !CONFIG.googleProgrammableSearch.cx) {
          return [];
        }

        const params = new URLSearchParams({
          key: CONFIG.googleProgrammableSearch.apiKey,
          cx: CONFIG.googleProgrammableSearch.cx,
          q: query,
          num: "6"
        });
        const response = await fetch(`https://www.googleapis.com/customsearch/v1?${params.toString()}`);
        if (!response.ok) throw new Error("Google Programmable Search request failed");
        const data = await response.json();
        return (data.items || []).map((item) => ({
          title: item.title,
          url: item.link,
          source: "Google Programmable Search",
          category: "Web",
          description: truncate(item.snippet || "Search result from configured engine.", 170),
          legalNote: "Source page"
        }));
      }
    }
  ],

  async search(query, categories) {
    const active = this.providers.filter((provider) =>
      provider.categories.some((category) => categories.includes(category))
    );

    const settled = await Promise.allSettled(active.map((provider) => provider.search(query)));
    const results = settled.flatMap((item) => item.status === "fulfilled" ? item.value : []);
    return VerifierAgent.dedupeResources(results);
  }
};

const PlannerAgent = {
  run(topic) {
    const keywords = extractKeywords(topic);
    const core = keywords[0] || topic;
    const support = keywords.slice(1, 5);

    return {
      topic,
      subtopics: [
        `${core} fundamentals`,
        support[0] ? `${support[0]} vocabulary and examples` : `${core} examples`,
        support[1] ? `${support[1]} practical patterns` : `${core} practical use`,
        `${core} advanced tradeoffs`
      ],
      levels: {
        beginner: {
          focus: `Build intuition for ${topic}`,
          subtopics: [`What ${topic} means`, "Core vocabulary", "Simple examples"]
        },
        intermediate: {
          focus: `Use ${topic} in realistic situations`,
          subtopics: ["How the parts work together", "Common patterns", "Practice tasks"]
        },
        advanced: {
          focus: `Reason deeply about ${topic}`,
          subtopics: ["Design tradeoffs", "Edge cases", "Current research or expert practice"]
        }
      }
    };
  }
};

const ResearchAgent = {
  async run(topic) {
    const resources = await ProviderRegistry.search(topic, ["books", "videos", "papers", "web"]);
    return resources.slice(0, 10);
  }
};

const ExplainerAgent = {
  run(plan, resources) {
    const resourceHint = resources[0]?.source || "public sources";

    return Object.entries(plan.levels).map(([level, detail]) => ({
      level,
      title: detail.focus,
      summary: makeSummary(plan.topic, level, resourceHint),
      keyPoints: makeKeyPoints(plan.topic, level, detail.subtopics),
      nextSteps: makeNextSteps(plan.topic, level),
      diagram: DiagramAgent.run(plan.topic, level, detail.subtopics)
    }));
  }
};

const VerifierAgent = {
  run(sections, resources) {
    return sections.map((section) => ({
      ...section,
      keyPoints: uniqueList(section.keyPoints).filter(Boolean),
      nextSteps: uniqueList(section.nextSteps).filter(Boolean),
      summary: section.summary || `Start with the main ideas of ${section.title}.`,
      hasSources: resources.length > 0
    }));
  },

  dedupeResources(resources) {
    const seen = new Set();
    return resources.filter((resource) => {
      const key = normalize(`${resource.title}-${resource.url}`);
      if (!resource.title || !resource.url || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
};

const DiagramAgent = {
  run(topic, level, subtopics) {
    const safeTopic = titleCase(topic).slice(0, 36);
    const labels = subtopics.map((item) => titleCase(item).slice(0, 30));

    if (level === "beginner") {
      return [
        `+${"-".repeat(Math.max(18, safeTopic.length + 2))}+`,
        `| ${safeTopic.padEnd(Math.max(16, safeTopic.length))} |`,
        `+${"-".repeat(Math.max(18, safeTopic.length + 2))}+`,
        "        |",
        "        v",
        `  ${labels[0] || "Idea"} -> ${labels[1] || "Example"} -> ${labels[2] || "Practice"}`
      ].join("\n");
    }

    if (level === "intermediate") {
      return [
        "Input / Question",
        "       |",
        "       v",
        `[ ${labels[0] || "Concepts"} ] --> [ ${labels[1] || "Patterns"} ]`,
        "       |                         |",
        "       v                         v",
        `[ ${labels[2] || "Practice"} ] <-- feedback -- [ Real examples ]`
      ].join("\n");
    }

    return [
      "             +------------------+",
      "             | Expert reasoning |",
      "             +------------------+",
      "              /        |        \\",
      `   ${labels[0] || "Tradeoffs"}  ${labels[1] || "Edge cases"}  ${labels[2] || "Research"}`,
      "              \\        |        /",
      "             Better decisions"
    ].join("\n");
  }
};

async function runLearningFlow(topic) {
  setLoading(true, "Planning");
  clearResults();
  logAgent("Planner Agent", `Breaking "${topic}" into beginner, intermediate, and advanced levels.`);

  try {
    const plan = PlannerAgent.run(topic);

    logAgent("Research Agent", "Querying public catalogs, official search pages, open papers, and lawful platforms.");
    const resources = await ResearchAgent.run(topic);
    state.lastResources = resources;

    logAgent("Explainer Agent", "Writing concise explanations in plain language.");
    const explained = ExplainerAgent.run(plan, resources);

    logAgent("Diagram Agent", "Adding ASCII sketches for the main mental model.");
    logAgent("Verifier Agent", "Checking for empty sections, duplicate resources, and source presence.");
    const verified = VerifierAgent.run(explained, resources);

    state.currentPath = { plan, sections: verified, resources };
    state.activeLevel = "beginner";
    els.pathTitle.textContent = `Learning path for ${topic}`;
    els.searchInput.value = topic;
    renderTabs();
    renderLearningPath();
    renderResources(resources);
    setSearchState(resources.length ? `${resources.length} legal source links found.` : "No inline resources found. Try a narrower search.");
    setLoading(false, "Ready");
  } catch (error) {
    console.error(error);
    setLoading(false, "Error");
    setSearchState("Something went wrong while building the path. Try again or use a more specific topic.", true);
    logAgent("Verifier Agent", `Error handled: ${error.message}`);
  }
}

async function runSearch(query, categories) {
  setLoading(true, "Searching");
  setSearchState("Searching legal/public providers...");
  els.resourceResults.innerHTML = "";
  logAgent("Research Agent", `Searching ${categories.join(", ")} for "${query}".`);

  try {
    const results = await ProviderRegistry.search(query, categories);
    state.lastResources = results;
    renderResources(results);
    setSearchState(results.length ? `${results.length} source links found.` : "No results from configured providers. Try another query or category.");
    logAgent("Verifier Agent", "Removed duplicate and empty resource links.");
  } catch (error) {
    console.error(error);
    setSearchState("Search failed. Some public APIs may be temporarily unavailable.", true);
    logAgent("Verifier Agent", `Search error handled: ${error.message}`);
  } finally {
    setLoading(false, "Ready");
  }
}

function renderLearningPath() {
  els.learningCards.innerHTML = "";
  if (!state.currentPath) return;

  const section = state.currentPath.sections.find((item) => item.level === state.activeLevel);
  if (!section) return;

  const node = els.levelTemplate.content.cloneNode(true);
  node.querySelector(".level-label").textContent = levelNames[section.level];
  node.querySelector("h3").textContent = section.title;
  node.querySelector(".summary").textContent = section.summary;
  renderList(node.querySelector(".key-points"), section.keyPoints);
  renderList(node.querySelector(".next-steps"), section.nextSteps);
  node.querySelector(".ascii-diagram").textContent = section.diagram;
  els.learningCards.appendChild(node);
}

function renderResources(resources) {
  els.resourceResults.innerHTML = "";

  resources.forEach((resource) => {
    const article = document.createElement("article");
    article.className = "resource-card";

    const meta = document.createElement("div");
    meta.className = "resource-meta";
    meta.innerHTML = `<span class="badge">${escapeHtml(resource.category)}</span><span>${escapeHtml(resource.source)}</span><span>${escapeHtml(resource.legalNote)}</span>`;

    const title = document.createElement("h3");
    const link = document.createElement("a");
    link.href = resource.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = resource.title;
    title.appendChild(link);

    const description = document.createElement("p");
    description.textContent = resource.description || "Source page.";

    article.append(meta, title, description);
    els.resourceResults.appendChild(article);
  });
}

function renderTabs() {
  els.tabs.forEach((tab) => {
    const active = tab.dataset.level === state.activeLevel;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
}

function renderList(list, items) {
  list.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.appendChild(li);
  });
}

function logAgent(agent, message) {
  const li = document.createElement("li");
  li.innerHTML = `<strong>${escapeHtml(agent)}:</strong> ${escapeHtml(message)}`;
  els.agentLog.appendChild(li);
  els.agentLog.scrollTop = els.agentLog.scrollHeight;
}

function setLoading(isLoading, label) {
  els.statusPill.textContent = label;
  document.body.classList.toggle("is-loading", isLoading);
  document.querySelectorAll("button").forEach((button) => {
    if (button.id !== "clearLogButton") button.disabled = isLoading;
  });
}

function setSearchState(message, isError = false) {
  els.searchState.textContent = message;
  els.searchState.classList.toggle("error", isError);
}

function clearResults() {
  setSearchState("Searching legal/public providers...");
  els.resourceResults.innerHTML = "";
}

function extractKeywords(text) {
  return normalize(text)
    .split(" ")
    .filter((word) => word.length > 2 && !stopWords.has(word))
    .slice(0, 8);
}

function makeSummary(topic, level, sourceName) {
  const simpleTopic = titleCase(topic);
  const summaries = {
    beginner: `${simpleTopic} starts with a few core ideas. At this level, focus on what it is, why people use it, and one simple example you can explain back in your own words. The first resources come from ${sourceName} and other lawful sources.`,
    intermediate: `At the intermediate level, ${topic} becomes about connections. You learn how the pieces interact, practice small projects or problems, and compare different ways to solve the same task.`,
    advanced: `Advanced ${topic} means making good judgments. Study tradeoffs, edge cases, expert vocabulary, and recent work so you can explain not just what works, but why it works.`
  };
  return summaries[level];
}

function makeKeyPoints(topic, level, subtopics) {
  const topicName = titleCase(topic);
  const base = {
    beginner: [
      `Define ${topicName} in one short sentence.`,
      `Learn the minimum vocabulary: ${subtopics.join(", ")}.`,
      "Use one everyday analogy and one real example."
    ],
    intermediate: [
      `Map how the main parts of ${topic} depend on each other.`,
      "Practice with guided examples before open-ended projects.",
      "Compare at least two approaches and note when each is useful."
    ],
    advanced: [
      "Study limitations, failure modes, and assumptions.",
      "Read primary sources, official docs, or expert case studies.",
      `Teach ${topic} to someone else and defend your reasoning.`
    ]
  };
  return base[level];
}

function makeNextSteps(topic, level) {
  const steps = {
    beginner: [
      `Watch or read one introductory overview of ${topic}.`,
      "Write five terms and their plain-language meanings.",
      "Build a tiny example or solve one beginner exercise."
    ],
    intermediate: [
      "Create a small project, timeline, outline, or worked example.",
      "Search for official docs and compare them with a tutorial.",
      "Explain the common mistakes and how to avoid them."
    ],
    advanced: [
      "Read a paper, standard, expert guide, or source implementation.",
      "Analyze tradeoffs across speed, cost, accuracy, ethics, or maintainability.",
      "Design a capstone project with measurable success criteria."
    ]
  };
  return steps[level];
}

function uniqueList(items) {
  return Array.from(new Set(items.map((item) => item.trim())));
}

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function titleCase(text) {
  return text.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function truncate(text, length) {
  return text.length > length ? `${text.slice(0, length - 1)}...` : text;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

els.topicForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const topic = els.topicInput.value.trim();
  if (topic) runLearningFlow(topic);
});

els.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = els.searchInput.value.trim() || els.topicInput.value.trim();
  const categories = Array.from(new FormData(els.searchForm).getAll("category"));

  if (!query) {
    setSearchState("Enter a topic or search query first.", true);
    return;
  }

  if (!categories.length) {
    setSearchState("Select at least one content type.", true);
    return;
  }

  runSearch(query, categories);
});

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.activeLevel = tab.dataset.level;
    renderTabs();
    renderLearningPath();
  });
});

els.clearLogButton.addEventListener("click", () => {
  els.agentLog.innerHTML = "<li>Agent log cleared. Ready for the next topic.</li>";
});
