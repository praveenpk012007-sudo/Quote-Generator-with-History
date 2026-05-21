/**
 * QuoteForge — Frontend Application
 * Handles quote generation, history management, favorites, and UI interactions
 */

// ============================================
//  Configuration & State
// ============================================
const API_BASE = window.location.origin;
const ENDPOINTS = {
    quote: `${API_BASE}/api/quote`,
    history: `${API_BASE}/api/history`,
    authors: `${API_BASE}/api/authors`,
    favorite: (id) => `${API_BASE}/api/quote/${id}/favorite`,
    deleteQuote: (id) => `${API_BASE}/api/quote/${id}`,
    clearHistory: `${API_BASE}/api/history`,
};

let currentQuote = null;
let isLoading = false;

// ============================================
//  DOM References
// ============================================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const elements = {
    generateBtn: $('#generate-btn'),
    quoteText: $('#quote-text'),
    authorName: $('#author-name'),
    quoteContent: $('#quote-content'),
    loadingState: $('#loading-state'),
    quoteActions: $('#quote-actions'),
    copyBtn: $('#copy-btn'),
    favBtn: $('#fav-btn'),
    shareBtn: $('#share-btn'),
    historyList: $('#history-list'),
    emptyState: $('#empty-state'),
    authorFilter: $('#author-filter'),
    clearHistoryBtn: $('#clear-history-btn'),
    themeToggle: $('#theme-toggle'),
    totalQuotes: $('#total-quotes'),
    toastContainer: $('#toast-container'),
    confirmModal: $('#confirm-modal'),
    modalCancel: $('#modal-cancel'),
    modalConfirm: $('#modal-confirm'),
    quoteCard: $('#quote-card'),
};

// ============================================
//  Theme Management
// ============================================
function initTheme() {
    const saved = localStorage.getItem('quoteforge-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('quoteforge-theme', next);
}

// ============================================
//  API Functions
// ============================================
async function fetchNewQuote() {
    const res = await fetch(ENDPOINTS.quote);
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return await res.json();
}

async function fetchHistory(author = '') {
    const params = new URLSearchParams({ limit: '50' });
    if (author) params.set('author', author);
    const res = await fetch(`${ENDPOINTS.history}?${params}`);
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return await res.json();
}

async function fetchAuthors() {
    const res = await fetch(ENDPOINTS.authors);
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return await res.json();
}

async function toggleFavorite(id) {
    const res = await fetch(ENDPOINTS.favorite(id), { method: 'PATCH' });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return await res.json();
}

async function deleteQuote(id) {
    const res = await fetch(ENDPOINTS.deleteQuote(id), { method: 'DELETE' });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return await res.json();
}

async function clearAllHistory() {
    const res = await fetch(ENDPOINTS.clearHistory, { method: 'DELETE' });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return await res.json();
}

// ============================================
//  Quote Generation
// ============================================
async function generateQuote() {
    if (isLoading) return;
    isLoading = true;

    // UI: show loading
    elements.generateBtn.disabled = true;
    elements.quoteContent.classList.add('hidden');
    elements.loadingState.classList.add('active');

    try {
        const quote = await fetchNewQuote();
        currentQuote = quote;

        // Update quote display
        elements.quoteText.textContent = quote.quote_text;
        elements.authorName.textContent = quote.author;

        // Update favorite button
        elements.favBtn.disabled = false;
        updateFavoriteButton(quote.is_favorite);

        // Animate in
        elements.loadingState.classList.remove('active');
        elements.quoteContent.classList.remove('hidden');
        elements.quoteContent.classList.add('quote-enter');
        setTimeout(() => elements.quoteContent.classList.remove('quote-enter'), 600);

        // Refresh history and authors
        await Promise.all([loadHistory(), loadAuthors()]);

        showToast('✨', 'New quote generated!', 'success');
    } catch (err) {
        console.error('Failed to generate quote:', err);
        elements.loadingState.classList.remove('active');
        elements.quoteContent.classList.remove('hidden');
        showToast('❌', 'Failed to fetch quote. Please try again.', 'error');
    } finally {
        isLoading = false;
        elements.generateBtn.disabled = false;
    }
}

// ============================================
//  History Management
// ============================================
async function loadHistory() {
    try {
        const filter = elements.authorFilter.value;
        const data = await fetchHistory(filter);
        renderHistory(data.quotes);
        elements.totalQuotes.textContent = data.total;
    } catch (err) {
        console.error('Failed to load history:', err);
    }
}

function renderHistory(quotes) {
    if (!quotes || quotes.length === 0) {
        elements.historyList.innerHTML = '';
        elements.historyList.appendChild(createEmptyState());
        return;
    }

    elements.historyList.innerHTML = '';
    quotes.forEach((quote, index) => {
        const item = createHistoryItem(quote, index);
        elements.historyList.appendChild(item);
    });
}

function createEmptyState() {
    const div = document.createElement('div');
    div.className = 'empty-state';
    div.id = 'empty-state';
    div.innerHTML = `
        <div class="empty-icon">📝</div>
        <p class="empty-text">No quotes yet</p>
        <p class="empty-subtext">Generate your first quote to start building your collection</p>
    `;
    return div;
}

function createHistoryItem(quote, index) {
    const div = document.createElement('div');
    div.className = `history-item${quote.is_favorite ? ' favorite-item' : ''}`;
    div.style.animationDelay = `${index * 0.05}s`;
    div.dataset.quoteId = quote.id;

    const timeAgo = formatTimeAgo(quote.created_at);

    div.innerHTML = `
        <div class="history-item-content">
            <p class="history-quote-text">"${escapeHtml(quote.quote_text)}"</p>
            <div class="history-item-actions">
                <button class="history-action-btn fav-history-btn ${quote.is_favorite ? 'active' : ''}" 
                        title="${quote.is_favorite ? 'Unfavorite' : 'Favorite'}" 
                        data-id="${quote.id}">
                    <svg viewBox="0 0 24 24" fill="${quote.is_favorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
                    </svg>
                </button>
                <button class="history-action-btn copy-history-btn" title="Copy" data-text="${escapeAttr(quote.quote_text)}" data-author="${escapeAttr(quote.author)}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                        <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
                    </svg>
                </button>
                <button class="history-action-btn delete-history-btn" title="Delete" data-id="${quote.id}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3,6 5,6 21,6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
                    </svg>
                </button>
            </div>
        </div>
        <div class="history-item-meta">
            <span class="history-author">— ${escapeHtml(quote.author)}</span>
            <span class="history-date">${timeAgo}</span>
        </div>
    `;

    return div;
}

// ============================================
//  Authors Filter
// ============================================
async function loadAuthors() {
    try {
        const data = await fetchAuthors();
        const current = elements.authorFilter.value;
        elements.authorFilter.innerHTML = '<option value="">All Authors</option>';
        data.authors.forEach((author) => {
            const opt = document.createElement('option');
            opt.value = author;
            opt.textContent = author;
            if (author === current) opt.selected = true;
            elements.authorFilter.appendChild(opt);
        });
    } catch (err) {
        console.error('Failed to load authors:', err);
    }
}

// ============================================
//  Favorite Toggle
// ============================================
function updateFavoriteButton(isFavorite) {
    if (isFavorite) {
        elements.favBtn.classList.add('active');
        elements.favBtn.querySelector('svg').setAttribute('fill', 'currentColor');
    } else {
        elements.favBtn.classList.remove('active');
        elements.favBtn.querySelector('svg').setAttribute('fill', 'none');
    }
}

async function handleFavoriteToggle(quoteId) {
    try {
        const updated = await toggleFavorite(quoteId);
        if (currentQuote && currentQuote.id === quoteId) {
            currentQuote.is_favorite = updated.is_favorite;
            updateFavoriteButton(updated.is_favorite);
        }
        await loadHistory();
        showToast(
            updated.is_favorite ? '❤️' : '🤍',
            updated.is_favorite ? 'Added to favorites!' : 'Removed from favorites',
            'info'
        );
    } catch (err) {
        console.error('Failed to toggle favorite:', err);
        showToast('❌', 'Failed to update favorite', 'error');
    }
}

// ============================================
//  Copy & Share
// ============================================
async function copyQuote(text, author) {
    const fullText = `"${text}" — ${author}`;
    try {
        await navigator.clipboard.writeText(fullText);
        showToast('📋', 'Quote copied to clipboard!', 'success');
        return true;
    } catch {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = fullText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast('📋', 'Quote copied to clipboard!', 'success');
        return true;
    }
}

async function shareQuote() {
    if (!currentQuote) return;
    const text = `"${currentQuote.quote_text}" — ${currentQuote.author}`;

    if (navigator.share) {
        try {
            await navigator.share({ title: 'QuoteForge', text });
        } catch (err) {
            if (err.name !== 'AbortError') {
                await copyQuote(currentQuote.quote_text, currentQuote.author);
            }
        }
    } else {
        await copyQuote(currentQuote.quote_text, currentQuote.author);
    }
}

// ============================================
//  Delete Quotes
// ============================================
async function handleDeleteQuote(quoteId) {
    try {
        await deleteQuote(quoteId);
        // Animate out the item
        const item = document.querySelector(`[data-quote-id="${quoteId}"]`);
        if (item) {
            item.style.transition = 'all 0.3s ease';
            item.style.opacity = '0';
            item.style.transform = 'translateX(50px)';
            setTimeout(() => item.remove(), 300);
        }

        // If we deleted the current quote, reset the fav button
        if (currentQuote && currentQuote.id === quoteId) {
            currentQuote = null;
            elements.favBtn.disabled = true;
            updateFavoriteButton(false);
        }

        // Refresh data after animation
        setTimeout(async () => {
            await Promise.all([loadHistory(), loadAuthors()]);
        }, 350);

        showToast('🗑️', 'Quote deleted', 'info');
    } catch (err) {
        console.error('Failed to delete quote:', err);
        showToast('❌', 'Failed to delete quote', 'error');
    }
}

// ============================================
//  Confirm Modal
// ============================================
let modalResolve = null;

function showConfirmModal(title, text) {
    $('#modal-title').textContent = title;
    $('#modal-text').textContent = text;
    elements.confirmModal.classList.add('active');

    return new Promise((resolve) => {
        modalResolve = resolve;
    });
}

function hideConfirmModal(result) {
    elements.confirmModal.classList.remove('active');
    if (modalResolve) {
        modalResolve(result);
        modalResolve = null;
    }
}

async function handleClearHistory() {
    const confirmed = await showConfirmModal(
        'Clear History',
        'Are you sure you want to delete all saved quotes? This action cannot be undone.'
    );

    if (confirmed) {
        try {
            await clearAllHistory();
            currentQuote = null;
            elements.favBtn.disabled = true;
            updateFavoriteButton(false);
            elements.quoteText.textContent = 'Click the button below to generate your first inspirational quote';
            elements.authorName.textContent = 'QuoteForge';
            await Promise.all([loadHistory(), loadAuthors()]);
            showToast('🧹', 'History cleared!', 'success');
        } catch (err) {
            console.error('Failed to clear history:', err);
            showToast('❌', 'Failed to clear history', 'error');
        }
    }
}

// ============================================
//  Toast Notifications
// ============================================
function showToast(icon, message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-icon">${icon}</span><span>${message}</span>`;
    elements.toastContainer.appendChild(toast);

    // Auto-remove after 3s
    setTimeout(() => {
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============================================
//  Utility Functions
// ============================================
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function escapeAttr(str) {
    return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatTimeAgo(dateStr) {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 10) return 'just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
}

// ============================================
//  Event Listeners
// ============================================
function initEventListeners() {
    // Generate button
    elements.generateBtn.addEventListener('click', generateQuote);

    // Keyboard shortcut: Space or Enter to generate
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
        if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            generateQuote();
        }
    });

    // Theme toggle
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Copy button
    elements.copyBtn.addEventListener('click', async () => {
        if (!currentQuote) return;
        const success = await copyQuote(currentQuote.quote_text, currentQuote.author);
        if (success) {
            elements.copyBtn.classList.add('copied');
            const label = elements.copyBtn.querySelector('.action-label');
            label.textContent = 'Copied!';
            setTimeout(() => {
                elements.copyBtn.classList.remove('copied');
                label.textContent = 'Copy';
            }, 2000);
        }
    });

    // Favorite button (main quote)
    elements.favBtn.addEventListener('click', () => {
        if (currentQuote) handleFavoriteToggle(currentQuote.id);
    });

    // Share button
    elements.shareBtn.addEventListener('click', shareQuote);

    // Author filter
    elements.authorFilter.addEventListener('change', loadHistory);

    // Clear history
    elements.clearHistoryBtn.addEventListener('click', handleClearHistory);

    // History list: delegated events
    elements.historyList.addEventListener('click', (e) => {
        const favBtn = e.target.closest('.fav-history-btn');
        if (favBtn) {
            handleFavoriteToggle(parseInt(favBtn.dataset.id));
            return;
        }

        const copyBtn = e.target.closest('.copy-history-btn');
        if (copyBtn) {
            copyQuote(copyBtn.dataset.text, copyBtn.dataset.author);
            return;
        }

        const deleteBtn = e.target.closest('.delete-history-btn');
        if (deleteBtn) {
            handleDeleteQuote(parseInt(deleteBtn.dataset.id));
            return;
        }
    });

    // Modal
    elements.modalCancel.addEventListener('click', () => hideConfirmModal(false));
    elements.modalConfirm.addEventListener('click', () => hideConfirmModal(true));
    elements.confirmModal.addEventListener('click', (e) => {
        if (e.target === elements.confirmModal) hideConfirmModal(false);
    });

    // Escape key to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') hideConfirmModal(false);
    });
}

// ============================================
//  Initialization
// ============================================
async function init() {
    initTheme();
    initEventListeners();

    // Load existing data
    try {
        await Promise.all([loadHistory(), loadAuthors()]);
    } catch (err) {
        console.error('Failed to initialize:', err);
    }
}

// Start the app
document.addEventListener('DOMContentLoaded', init);
