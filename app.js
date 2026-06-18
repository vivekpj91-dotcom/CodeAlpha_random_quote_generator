// Built-in high-quality quotes
const BUILTIN_QUOTES = [
    {
        id: "builtin-1",
        text: "The only way to do great work is to love what you do.",
        author: "Steve Jobs",
        category: "Inspirational"
    },
    {
        id: "builtin-2",
        text: "Believe you can and you're halfway there.",
        author: "Theodore Roosevelt",
        category: "Inspirational"
    },
    {
        id: "builtin-3",
        text: "Act as if what you do makes a difference. It does.",
        author: "William James",
        category: "Inspirational"
    },
    {
        id: "builtin-4",
        text: "The only true wisdom is in knowing you know nothing.",
        author: "Socrates",
        category: "Wisdom"
    },
    {
        id: "builtin-5",
        text: "In the middle of difficulty lies opportunity.",
        author: "Albert Einstein",
        category: "Wisdom"
    },
    {
        id: "builtin-6",
        text: "It is the mark of an educated mind to be able to entertain a thought without accepting it.",
        author: "Aristotle",
        category: "Wisdom"
    },
    {
        id: "builtin-7",
        text: "Technology is best when it brings people together.",
        author: "Matt Mullenweg",
        category: "Technology"
    },
    {
        id: "builtin-8",
        text: "The web as I envisaged it, we have not seen it yet. The future is still so much bigger than the past.",
        author: "Tim Berners-Lee",
        category: "Technology"
    },
    {
        id: "builtin-9",
        text: "The human spirit must prevail over technology.",
        author: "Albert Einstein",
        category: "Technology"
    },
    {
        id: "builtin-10",
        text: "In three words I can sum up everything I've learned about life: it goes on.",
        author: "Robert Frost",
        category: "Life"
    },
    {
        id: "builtin-11",
        text: "Life is what happens when you're busy making other plans.",
        author: "John Lennon",
        category: "Life"
    },
    {
        id: "builtin-12",
        text: "Good friends, good books, and a sleepy conscience: this is the ideal life.",
        author: "Mark Twain",
        category: "Life"
    }
];

// App State
const State = {
    customQuotes: [],
    activeCategory: "all",
    currentQuote: null,
    speechSynthesis: window.speechSynthesis,
    speechUtterance: null,
    isSpeaking: false,

    // Load custom quotes from localStorage
    load() {
        const local = localStorage.getItem("auraquote_custom");
        if (local) {
            try {
                this.customQuotes = JSON.parse(local);
            } catch (e) {
                console.error("Error parsing custom quotes", e);
                this.customQuotes = [];
            }
        }
    },

    // Save custom quotes to localStorage
    save() {
        localStorage.setItem("auraquote_custom", JSON.stringify(this.customQuotes));
    },

    // Combine built-in and custom quotes
    getAllQuotes() {
        return [...BUILTIN_QUOTES, ...this.customQuotes];
    },

    // Get quotes filtered by category
    getFilteredQuotes() {
        const all = this.getAllQuotes();
        if (this.activeCategory === "all") {
            return all;
        }
        return all.filter(q => q.category.toLowerCase() === this.activeCategory.toLowerCase());
    },

    // Get list of unique categories with quote counts
    getCategories() {
        const catMap = {};
        const all = this.getAllQuotes();
        all.forEach(q => {
            const cat = q.category.trim();
            if (cat) {
                // Normalize casing
                const normalized = cat.charAt(0).toUpperCase() + cat.slice(1).toLowerCase();
                catMap[normalized] = (catMap[normalized] || 0) + 1;
            }
        });
        return catMap;
    }
};

// DOM Elements
const DOM = {
    themeToggle: document.getElementById("theme-toggle"),
    btnCustomToggle: document.getElementById("btn-custom-toggle"),
    categoryTags: document.getElementById("category-tags"),
    quoteCard: document.getElementById("quote-card"),
    quoteText: document.getElementById("quote-text"),
    quoteAuthor: document.getElementById("quote-author"),
    quoteTag: document.getElementById("quote-tag"),
    
    // Actions
    btnSpeak: document.getElementById("btn-speak"),
    btnCopy: document.getElementById("btn-copy"),
    btnShare: document.getElementById("btn-share"),
    btnNextQuote: document.getElementById("btn-next-quote"),
    toast: document.getElementById("toast-notify"),

    // Drawer / Form
    customDrawer: document.getElementById("custom-drawer"),
    btnCloseDrawer: document.getElementById("btn-close-drawer"),
    customForm: document.getElementById("custom-quote-form"),
    inputQuote: document.getElementById("input-quote"),
    inputAuthor: document.getElementById("input-author"),
    inputCategory: document.getElementById("input-category"),
    customQuotesList: document.getElementById("custom-quotes-list")
};

// Initialize App
function initApp() {
    State.load();
    setupTheme();
    setupEventListeners();
    renderCategoryTags();
    displayNewQuote(true); // load initial quote without delay transition
    renderCustomQuotesList();
}

// Setup Theme
function setupTheme() {
    const saved = localStorage.getItem("auraquote_theme") || "light";
    document.documentElement.setAttribute("data-theme", saved);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("auraquote_theme", next);
}

// Render Category Pills
function renderCategoryTags() {
    const categories = State.getCategories();
    const active = State.activeCategory.toLowerCase();
    
    DOM.categoryTags.innerHTML = "";

    // "All" Tag
    const allPill = document.createElement("button");
    allPill.className = `tag-pill ${active === "all" ? "active" : ""}`;
    allPill.textContent = `All (${State.getAllQuotes().length})`;
    allPill.addEventListener("click", () => {
        State.activeCategory = "all";
        renderCategoryTags();
        displayNewQuote();
    });
    DOM.categoryTags.appendChild(allPill);

    // Dynamic Tags
    Object.keys(categories).sort().forEach(cat => {
        const pill = document.createElement("button");
        pill.className = `tag-pill ${active === cat.toLowerCase() ? "active" : ""}`;
        pill.textContent = `${cat} (${categories[cat]})`;
        pill.addEventListener("click", () => {
            State.activeCategory = cat;
            renderCategoryTags();
            displayNewQuote();
        });
        DOM.categoryTags.appendChild(pill);
    });
}

// Display Quote with Smooth Fade transition
function displayNewQuote(instant = false) {
    // Stop speech synthesis if playing
    stopSpeech();

    const pool = State.getFilteredQuotes();
    if (pool.length === 0) {
        DOM.quoteText.textContent = "No quotes available in this category.";
        DOM.quoteAuthor.textContent = "";
        DOM.quoteTag.textContent = "Empty";
        State.currentQuote = null;
        return;
    }

    // Pick a random quote, ensuring it's different if possible
    let chosen = null;
    if (pool.length === 1) {
        chosen = pool[0];
    } else {
        do {
            const randIdx = Math.floor(Math.random() * pool.length);
            chosen = pool[randIdx];
        } while (State.currentQuote && chosen.id === State.currentQuote.id);
    }

    State.currentQuote = chosen;

    const bodyWrap = DOM.quoteCard.querySelector(".quote-body");

    if (instant) {
        DOM.quoteText.textContent = chosen.text;
        DOM.quoteAuthor.textContent = `— ${chosen.author}`;
        DOM.quoteTag.textContent = chosen.category;
    } else {
        // Trigger smooth fade transition
        bodyWrap.classList.add("fade");
        setTimeout(() => {
            DOM.quoteText.textContent = chosen.text;
            DOM.quoteAuthor.textContent = `— ${chosen.author}`;
            DOM.quoteTag.textContent = chosen.category;
            bodyWrap.classList.remove("fade");
        }, 250); // Matches CSS transition delay
    }
}

// ----------------------------------------------------
// UTILITY FUNCTIONS (Speak, Copy, Share)
// ----------------------------------------------------
function speakQuote() {
    if (!State.currentQuote) return;

    if (State.isSpeaking) {
        stopSpeech();
        return;
    }

    // Setup voice utterance
    State.speechUtterance = new SpeechSynthesisUtterance(`${State.currentQuote.text} by ${State.currentQuote.author}`);
    State.speechUtterance.rate = 0.95; // Slightly slower for clearer speech
    
    State.speechUtterance.onend = () => {
        State.isSpeaking = false;
        updateSpeakButton();
    };

    State.speechUtterance.onerror = () => {
        State.isSpeaking = false;
        updateSpeakButton();
    };

    State.isSpeaking = true;
    updateSpeakButton();
    State.speechSynthesis.speak(State.speechUtterance);
}

function stopSpeech() {
    if (State.isSpeaking) {
        State.speechSynthesis.cancel();
        State.isSpeaking = false;
        updateSpeakButton();
    }
}

function updateSpeakButton() {
    if (State.isSpeaking) {
        // Show pause/stop icon
        DOM.btnSpeak.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"/></svg>
        `;
        DOM.btnSpeak.title = "Stop Reading";
    } else {
        // Show audio icon
        DOM.btnSpeak.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
        `;
        DOM.btnSpeak.title = "Read Quote Aloud";
    }
}

function copyToClipboard() {
    if (!State.currentQuote) return;

    const formatted = `"${State.currentQuote.text}" — ${State.currentQuote.author}`;
    navigator.clipboard.writeText(formatted).then(() => {
        showToast("Copied to Clipboard!");
    }).catch(err => {
        console.error("Could not copy text", err);
    });
}

function shareQuote() {
    if (!State.currentQuote) return;

    const text = encodeURIComponent(`"${State.currentQuote.text}" — ${State.currentQuote.author}`);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${text}`;
    window.open(twitterUrl, "_blank");
}

function showToast(message) {
    DOM.toast.textContent = message;
    DOM.toast.classList.remove("hidden");
    
    // Hide toast after 2.5 seconds
    setTimeout(() => {
        DOM.toast.classList.add("hidden");
    }, 2500);
}

// ----------------------------------------------------
// DRAWER / CUSTOM QUOTES CRUD
// ----------------------------------------------------
function toggleDrawer() {
    DOM.customDrawer.classList.toggle("open");
}

function handleAddCustomQuote(e) {
    e.preventDefault();
    const text = DOM.inputQuote.value.trim();
    const author = DOM.inputAuthor.value.trim();
    const rawCategory = DOM.inputCategory.value.trim() || "Custom";
    
    // Normalize category string
    const category = rawCategory.charAt(0).toUpperCase() + rawCategory.slice(1).toLowerCase();

    if (!text || !author) return;

    const newQuote = {
        id: `custom-${Date.now()}`,
        text,
        author,
        category
    };

    State.customQuotes.push(newQuote);
    State.save();
    
    DOM.customForm.reset();
    renderCategoryTags();
    renderCustomQuotesList();
    showToast("Quote added successfully!");
}

function deleteCustomQuote(id) {
    if (confirm("Are you sure you want to delete this quote?")) {
        State.customQuotes = State.customQuotes.filter(q => q.id !== id);
        State.save();
        renderCategoryTags();
        renderCustomQuotesList();

        // If deleted quote was currently shown, load another one
        if (State.currentQuote && State.currentQuote.id === id) {
            displayNewQuote(true);
        }
        showToast("Quote deleted.");
    }
}

function renderCustomQuotesList() {
    DOM.customQuotesList.innerHTML = "";
    
    if (State.customQuotes.length === 0) {
        DOM.customQuotesList.innerHTML = `<p style="font-size: 13px; color: var(--text-secondary); text-align: center; margin-top: 10px;">No custom quotes added yet.</p>`;
        return;
    }

    State.customQuotes.forEach(q => {
        const item = document.createElement("div");
        item.className = "custom-quote-item";
        item.innerHTML = `
            <div class="item-content">
                <p class="item-text">"${escapeHTML(q.text)}"</p>
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <span class="item-author">— ${escapeHTML(q.author)}</span>
                    <span class="category-badge" style="font-size: 9px; padding: 2px 6px;">${escapeHTML(q.category)}</span>
                </div>
            </div>
            <button class="btn-delete-custom" data-id="${q.id}" title="Delete Quote">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            </button>
        `;
        DOM.customQuotesList.appendChild(item);
    });

    // Event delegation/handling for delete button
    DOM.customQuotesList.querySelectorAll(".btn-delete-custom").forEach(btn => {
        btn.addEventListener("click", () => deleteCustomQuote(btn.dataset.id));
    });
}

// HTML Escaping
function escapeHTML(str) {
    if (!str) return "";
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ----------------------------------------------------
// BIND EVENTS
// ----------------------------------------------------
function setupEventListeners() {
    DOM.themeToggle.addEventListener("click", toggleTheme);
    DOM.btnCustomToggle.addEventListener("click", toggleDrawer);
    DOM.btnCloseDrawer.addEventListener("click", toggleDrawer);

    // Quote actions
    DOM.btnNextQuote.addEventListener("click", () => displayNewQuote(false));
    DOM.btnSpeak.addEventListener("click", speakQuote);
    DOM.btnCopy.addEventListener("click", copyToClipboard);
    DOM.btnShare.addEventListener("click", shareQuote);

    // Form submit
    DOM.customForm.addEventListener("submit", handleAddCustomQuote);

    // Close drawer if click outside of drawer panel
    DOM.customDrawer.addEventListener("click", (e) => {
        if (e.target === DOM.customDrawer) {
            toggleDrawer();
        }
    });

    // Space key to get a new quote (optional, fun feature)
    window.addEventListener("keydown", (e) => {
        const tag = document.activeElement.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;

        if (e.key === " ") {
            e.preventDefault(); // Stop page scrolling
            displayNewQuote();
        }
    });
}

// Bootstrap
document.addEventListener("DOMContentLoaded", initApp);
