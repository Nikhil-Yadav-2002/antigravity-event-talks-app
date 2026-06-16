// App State
let allNotes = [];
let selectedNotes = new Set();
let currentFilter = 'all';
let searchQuery = '';

// DOM Elements
const notesFeed = document.getElementById('notesFeed');
const loadingState = document.getElementById('loadingState');
const errorState = document.getElementById('errorState');
const emptyState = document.getElementById('emptyState');
const errorMessage = document.getElementById('errorMessage');
const refreshBtn = document.getElementById('refreshBtn');
const refreshIcon = document.getElementById('refreshIcon');
const searchInput = document.getElementById('searchInput');
const filterPills = document.getElementById('filterPills');
const totalCount = document.getElementById('totalCount');
const featureCount = document.getElementById('featureCount');
const statusPill = document.getElementById('statusPill');
const floatingActionBar = document.getElementById('floatingActionBar');
const selectedCountText = document.getElementById('selectedCountText');
const clearSelectionBtn = document.getElementById('clearSelectionBtn');
const tweetSelectedBtn = document.getElementById('tweetSelectedBtn');

// Initial Setup
document.addEventListener('DOMContentLoaded', () => {
    fetchNotes();
    setupEventListeners();
});

// Event Listeners
function setupEventListeners() {
    // Refresh Button
    refreshBtn.addEventListener('click', () => {
        if (!refreshIcon.classList.contains('spinning')) {
            fetchNotes();
        }
    });

    // Search Input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        renderNotes();
    });

    // Filter Pills
    filterPills.addEventListener('click', (e) => {
        const targetPill = e.target.closest('.pill');
        if (!targetPill) return;

        // Update active class
        filterPills.querySelectorAll('.pill').forEach(pill => pill.classList.remove('active'));
        targetPill.classList.add('active');

        currentFilter = targetPill.dataset.type;
        renderNotes();
    });

    // Clear Selection
    clearSelectionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedNotes.clear();
        updateSelectionUI();
        renderNotes();
    });

    // Tweet Selected
    tweetSelectedBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        tweetSelected();
    });
}

// Fetch Notes from Backend
async function fetchNotes() {
    showLoading();
    try {
        const response = await fetch('/api/release-notes');
        const data = await response.json();
        
        if (data.success) {
            allNotes = data.updates;
            updateStats();
            renderNotes();
            showSuccessStatus();
        } else {
            showError(data.error || 'Failed to retrieve release notes.');
        }
    } catch (err) {
        showError('Network error occurred while fetching release notes.');
    }
}

// Helper to update statistics
function updateStats() {
    totalCount.textContent = allNotes.length;
    
    const features = allNotes.filter(n => n.type.toLowerCase().includes('feature'));
    featureCount.textContent = features.length;
}

// State display functions
function showLoading() {
    loadingState.classList.remove('hidden');
    errorState.classList.add('hidden');
    emptyState.classList.add('hidden');
    notesFeed.classList.add('hidden');
    refreshIcon.classList.add('spinning');
}

function showError(msg) {
    loadingState.classList.add('hidden');
    errorState.classList.remove('hidden');
    errorMessage.textContent = msg;
    refreshIcon.classList.remove('spinning');
    showErrorStatus();
}

function showSuccessStatus() {
    statusPill.classList.remove('error');
    statusPill.querySelector('.status-text').textContent = 'Connected';
}

function showErrorStatus() {
    statusPill.classList.add('error');
    statusPill.querySelector('.status-text').textContent = 'Offline / Error';
}

// Render release notes to feed
function renderNotes() {
    loadingState.classList.add('hidden');
    refreshIcon.classList.remove('spinning');
    
    // Filter logic
    const filteredNotes = allNotes.filter(note => {
        const matchesSearch = stripHtml(note.content).toLowerCase().includes(searchQuery) || 
                              note.date.toLowerCase().includes(searchQuery) ||
                              note.type.toLowerCase().includes(searchQuery);
        
        const typeLower = note.type.toLowerCase();
        let matchesFilter = false;
        
        if (currentFilter === 'all') {
            matchesFilter = true;
        } else if (currentFilter === 'feature') {
            matchesFilter = typeLower.includes('feature');
        } else if (currentFilter === 'issue') {
            matchesFilter = typeLower.includes('issue');
        } else if (currentFilter === 'deprecation') {
            matchesFilter = typeLower.includes('deprecation');
        } else if (currentFilter === 'general') {
            matchesFilter = !typeLower.includes('feature') && 
                            !typeLower.includes('issue') && 
                            !typeLower.includes('deprecation');
        }
        
        return matchesSearch && matchesFilter;
    });

    if (filteredNotes.length === 0) {
        emptyState.classList.remove('hidden');
        notesFeed.classList.add('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    notesFeed.classList.remove('hidden');
    notesFeed.innerHTML = '';

    filteredNotes.forEach(note => {
        const isSelected = selectedNotes.has(note.id);
        const cardClass = getCardClass(note.type);
        
        const card = document.createElement('div');
        card.className = `note-card ${cardClass} ${isSelected ? 'selected' : ''}`;
        card.dataset.id = note.id;
        
        card.innerHTML = `
            <div class="card-selection">
                <div class="custom-checkbox"></div>
            </div>
            <div class="card-body">
                <div class="card-header-row">
                    <div class="card-meta">
                        <span class="category-tag ${cardClass}">${note.type}</span>
                        <span class="card-date">${note.date}</span>
                    </div>
                </div>
                <div class="card-text">${note.content}</div>
                <div class="card-actions">
                    ${note.link ? `<a href="${note.link}" target="_blank" class="btn btn-secondary btn-card" onclick="event.stopPropagation()">
                        <span class="material-symbols-outlined" style="font-size: 1rem">open_in_new</span>
                        <span>Read Docs</span>
                    </a>` : ''}
                    <button class="btn btn-tweet btn-card" onclick="tweetSingleNote(event, '${note.id}')">
                        <svg class="twitter-logo" viewBox="0 0 24 24" width="14" height="14">
                            <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
            </div>
        `;
        
        // Add card selection click
        card.addEventListener('click', (e) => {
            // Prevent selection if user clicked a link or button inside the card
            if (e.target.closest('a') || e.target.closest('button')) {
                return;
            }
            toggleNoteSelection(note.id);
        });
        
        notesFeed.appendChild(card);
    });
}

function getCardClass(type) {
    const t = type.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('issue')) return 'issue';
    if (t.includes('deprecation')) return 'deprecation';
    return 'general';
}

// Strip HTML tags helper
function stripHtml(html) {
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    // Replace anchor links with their text and a spacing, then return text
    return tmp.textContent || tmp.innerText || "";
}

// Toggle Note selection State
function toggleNoteSelection(id) {
    if (selectedNotes.has(id)) {
        selectedNotes.delete(id);
    } else {
        selectedNotes.add(id);
    }
    updateSelectionUI();
    
    // Toggle active state locally on card to avoid a full re-render
    const card = document.querySelector(`.note-card[data-id="${id}"]`);
    if (card) {
        card.classList.toggle('selected');
    }
}

// Update floating bottom bar state
function updateSelectionUI() {
    const count = selectedNotes.size;
    selectedCountText.textContent = `${count} ${count === 1 ? 'update' : 'updates'} selected`;
    
    if (count > 0) {
        floatingActionBar.classList.add('visible');
    } else {
        floatingActionBar.classList.remove('visible');
    }
}

// Launch Twitter Web Intent for Single Note
function tweetSingleNote(e, noteId) {
    if (e) e.stopPropagation();
    
    const note = allNotes.find(n => n.id === noteId);
    if (!note) return;
    
    const plainText = stripHtml(note.content).trim();
    const maxLength = 200; // Leave room for prefix, link, and tags
    
    let textToTweet = plainText;
    if (plainText.length > maxLength) {
        textToTweet = plainText.substring(0, maxLength) + '...';
    }
    
    const tweetText = `BigQuery Update [${note.date}] - ${note.type}:\n\n${textToTweet}\n\n#BigQuery #GCP`;
    const tweetUrl = note.link || 'https://cloud.google.com/bigquery';
    
    openTwitterIntent(tweetText, tweetUrl);
}

// Launch Twitter Web Intent for Multiple Selected Notes
function tweetSelected() {
    if (selectedNotes.size === 0) return;
    
    const selectedList = allNotes.filter(note => selectedNotes.has(note.id));
    
    let tweetText = '';
    let tweetUrl = 'https://cloud.google.com/bigquery'; // default back link
    
    if (selectedList.length === 1) {
        tweetSingleNote(null, selectedList[0].id);
        return;
    }
    
    // Summary Tweet formatting for multiple notes
    tweetText = `BigQuery Releases Summary 🚀\n\n`;
    
    selectedList.forEach((note, idx) => {
        const plainText = stripHtml(note.content).trim();
        const shortText = plainText.length > 50 ? plainText.substring(0, 50) + '...' : plainText;
        tweetText += `${idx + 1}. [${note.type}] ${shortText}\n`;
    });
    
    tweetText += `\n#BigQuery #GoogleCloud`;
    
    // If all selected updates have the same link, use it
    const firstLink = selectedList[0].link;
    if (firstLink && selectedList.every(n => n.link === firstLink)) {
        tweetUrl = firstLink;
    } else {
        tweetUrl = 'https://cloud.google.com/bigquery/docs/release-notes';
    }
    
    openTwitterIntent(tweetText, tweetUrl);
}

// Utility to open Twitter sharing window
function openTwitterIntent(text, url) {
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    
    // Open in a popup window centered on the screen
    const width = 550;
    const height = 420;
    const left = (window.innerWidth - width) / 2 + window.screenX;
    const top = (window.innerHeight - height) / 2 + window.screenY;
    
    window.open(
        twitterUrl, 
        'TwitterShare', 
        `width=${width},height=${height},top=${top},left=${left},toolbar=0,status=0`
    );
}
