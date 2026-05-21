"""
FastAPI application for the Random Quote Generator.

Serves a REST API for fetching random quotes (from ZenQuotes or a
built-in fallback list), managing quote history, and toggling favorites.
Also serves the frontend static files.
"""

import os
import random
from contextlib import asynccontextmanager
from typing import Optional

import requests
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from database import init_db, save_quote, get_history, toggle_favorite, delete_quote, get_authors, clear_history

# ---------------------------------------------------------------------------
# Fallback quotes (30+ diverse inspirational quotes)
# ---------------------------------------------------------------------------
FALLBACK_QUOTES: list[dict] = [
    {"text": "Imagination is more important than knowledge.", "author": "Albert Einstein"},
    {"text": "Life is what happens when you're busy making other plans.", "author": "John Lennon"},
    {"text": "The only way to do great work is to love what you do.", "author": "Steve Jobs"},
    {"text": "In the middle of difficulty lies opportunity.", "author": "Albert Einstein"},
    {"text": "Be yourself; everyone else is already taken.", "author": "Oscar Wilde"},
    {"text": "The truth is rarely pure and never simple.", "author": "Oscar Wilde"},
    {"text": "The unexamined life is not worth living.", "author": "Socrates"},
    {"text": "I think, therefore I am.", "author": "René Descartes"},
    {"text": "That which does not kill us makes us stronger.", "author": "Friedrich Nietzsche"},
    {"text": "The only thing we have to fear is fear itself.", "author": "Franklin D. Roosevelt"},
    {"text": "Darkness cannot drive out darkness; only light can do that.", "author": "Martin Luther King Jr."},
    {"text": "It does not matter how slowly you go as long as you do not stop.", "author": "Confucius"},
    {"text": "The journey of a thousand miles begins with one step.", "author": "Lao Tzu"},
    {"text": "An eye for an eye only ends up making the whole world blind.", "author": "Mahatma Gandhi"},
    {"text": "Be the change that you wish to see in the world.", "author": "Mahatma Gandhi"},
    {"text": "If you judge people, you have no time to love them.", "author": "Mother Teresa"},
    {"text": "Spread love everywhere you go. Let no one ever come to you without leaving happier.", "author": "Mother Teresa"},
    {"text": "The best and most beautiful things in the world cannot be seen or even touched — they must be felt with the heart.", "author": "Helen Keller"},
    {"text": "Believe you can and you're halfway there.", "author": "Theodore Roosevelt"},
    {"text": "Do what you can, with what you have, where you are.", "author": "Theodore Roosevelt"},
    {"text": "It is during our darkest moments that we must focus to see the light.", "author": "Aristotle"},
    {"text": "The mind is everything. What you think you become.", "author": "Buddha"},
    {"text": "The wound is the place where the Light enters you.", "author": "Rumi"},
    {"text": "What you seek is seeking you.", "author": "Rumi"},
    {"text": "And, when you want something, all the universe conspires in helping you to achieve it.", "author": "Paulo Coelho"},
    {"text": "Success is not final, failure is not fatal: it is the courage to continue that counts.", "author": "Winston Churchill"},
    {"text": "We make a living by what we get, but we make a life by what we give.", "author": "Winston Churchill"},
    {"text": "If you look at what you have in life, you'll always have more.", "author": "Oprah Winfrey"},
    {"text": "I have not failed. I've just found 10,000 ways that won't work.", "author": "Thomas Edison"},
    {"text": "The purpose of our lives is to be happy.", "author": "Dalai Lama"},
    {"text": "Get busy living or get busy dying.", "author": "Stephen King"},
    {"text": "You miss 100%% of the shots you don't take.", "author": "Wayne Gretzky"},
    {"text": "Whether you think you can or you think you can't, you're right.", "author": "Henry Ford"},
    {"text": "The best time to plant a tree was 20 years ago. The second best time is now.", "author": "Chinese Proverb"},
    {"text": "I am not a product of my circumstances. I am a product of my decisions.", "author": "Stephen Covey"},
    {"text": "Every strike brings me closer to the next home run.", "author": "Babe Ruth"},
    {"text": "To live is the rarest thing in the world. Most people exist, that is all.", "author": "Oscar Wilde"},
    {"text": "If you want to lift yourself up, lift up someone else.", "author": "Booker T. Washington"},
    {"text": "Knowing is not enough; we must apply. Wishing is not enough; we must do.", "author": "Bruce Lee"},
    {"text": "Absorb what is useful, discard what is useless and add what is specifically your own.", "author": "Bruce Lee"},
    {"text": "What lies behind us and what lies before us are tiny matters compared to what lies within us.", "author": "Ralph Waldo Emerson"},
    {"text": "The only impossible journey is the one you never begin.", "author": "Tony Robbins"},
    {"text": "Education is the most powerful weapon which you can use to change the world.", "author": "Nelson Mandela"},
    {"text": "It always seems impossible until it's done.", "author": "Nelson Mandela"},
    {"text": "I've learned that people will forget what you said, people will forget what you did, but people will never forget how you made them feel.", "author": "Maya Angelou"},
    {"text": "There is no greater agony than bearing an untold story inside you.", "author": "Maya Angelou"},
    {"text": "Whenever you find yourself on the side of the majority, it is time to pause and reflect.", "author": "Mark Twain"},
    {"text": "Twenty years from now you will be more disappointed by the things that you didn't do than by the ones you did do.", "author": "Mark Twain"},
    {"text": "All our dreams can come true, if we have the courage to pursue them.", "author": "Walt Disney"},
    {"text": "The way to get started is to quit talking and begin doing.", "author": "Walt Disney"},
]

# ---------------------------------------------------------------------------
# ZenQuotes API
# ---------------------------------------------------------------------------
ZENQUOTES_URL = "https://zenquotes.io/api/random"
ZENQUOTES_TIMEOUT = 5  # seconds


def _fetch_from_zenquotes() -> dict | None:
    """Try to fetch a random quote from ZenQuotes. Return None on failure."""
    try:
        resp = requests.get(ZENQUOTES_URL, timeout=ZENQUOTES_TIMEOUT)
        resp.raise_for_status()
        data = resp.json()
        if data and isinstance(data, list) and len(data) > 0:
            raw = data[0]
            text = raw.get("q", "").strip()
            author = raw.get("a", "").strip()
            if not text:
                return None
            if not author or author.lower() == "zenquotes.io":
                author = "Unknown"
            return {"text": text, "author": author}
    except Exception:
        pass
    return None


def _pick_fallback_quote() -> dict:
    """Return a random quote from the built-in fallback list."""
    return random.choice(FALLBACK_QUOTES)


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialise the database on startup."""
    init_db()
    yield


app = FastAPI(
    title="Random Quote Generator API",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow all origins for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# API routes
# ---------------------------------------------------------------------------


@app.get("/api/quote")
def api_get_quote():
    """Fetch a random quote (ZenQuotes → fallback) and save it to history."""
    quote_data = _fetch_from_zenquotes()
    if quote_data is None:
        quote_data = _pick_fallback_quote()

    saved = save_quote(quote_data["text"], quote_data["author"])
    return saved


@app.get("/api/history")
def api_get_history(
    limit: int = Query(default=50, ge=1, le=500),
    author: Optional[str] = Query(default=None),
):
    """Retrieve quote history, optionally filtered by author."""
    quotes = get_history(limit=limit, author_filter=author)
    return {"quotes": quotes, "total": len(quotes)}


@app.get("/api/authors")
def api_get_authors():
    """Return the distinct list of authors stored in the database."""
    return {"authors": get_authors()}


@app.patch("/api/quote/{quote_id}/favorite")
def api_toggle_favorite(quote_id: int):
    """Toggle the favorite flag on a quote."""
    try:
        updated = toggle_favorite(quote_id)
        return updated
    except ValueError:
        raise HTTPException(status_code=404, detail="Quote not found")


@app.delete("/api/quote/{quote_id}")
def api_delete_quote(quote_id: int):
    """Delete a single quote by id."""
    deleted = delete_quote(quote_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Quote not found")
    return {"success": True}


@app.delete("/api/history")
def api_clear_history():
    """Delete all quotes from history."""
    clear_history()
    return {"success": True}


# ---------------------------------------------------------------------------
# Frontend static files & catch-all
# ---------------------------------------------------------------------------

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend")


@app.get("/")
def serve_index():
    """Serve the frontend index.html at the root path."""
    index_path = os.path.join(FRONTEND_DIR, "index.html")
    if os.path.isfile(index_path):
        return FileResponse(index_path)
    return {"message": "Frontend not found. Place index.html in ../frontend/"}


# Mount static files AFTER API routes so they don't shadow /api/*
if os.path.isdir(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
