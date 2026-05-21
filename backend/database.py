"""
SQLite database module for the Random Quote Generator.

Manages quote storage, retrieval, favorites, and history
using a lightweight sqlite3 backend with no ORM.
"""

import sqlite3
import os
from typing import Optional

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "quotes.db")


def _get_connection() -> sqlite3.Connection:
    """Create a database connection with row_factory set to sqlite3.Row."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def _row_to_dict(row: sqlite3.Row) -> dict:
    """Convert a sqlite3.Row to a plain dictionary."""
    return dict(row)


def init_db() -> None:
    """Create the quotes table if it does not already exist."""
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS quotes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                quote_text TEXT NOT NULL,
                author TEXT NOT NULL,
                is_favorite BOOLEAN DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.commit()


def save_quote(quote_text: str, author: str) -> dict:
    """
    Insert a new quote and return the saved record as a dict.

    Args:
        quote_text: The text of the quote.
        author: The author of the quote.

    Returns:
        A dict with id, quote_text, author, is_favorite, and created_at.
    """
    with _get_connection() as conn:
        cursor = conn.execute(
            "INSERT INTO quotes (quote_text, author) VALUES (?, ?)",
            (quote_text, author),
        )
        conn.commit()
        quote_id = cursor.lastrowid

        row = conn.execute(
            "SELECT * FROM quotes WHERE id = ?", (quote_id,)
        ).fetchone()
        return _row_to_dict(row)


def get_history(limit: int = 50, author_filter: Optional[str] = None) -> list[dict]:
    """
    Retrieve quote history, newest first.

    Args:
        limit: Maximum number of rows to return (default 50).
        author_filter: If provided, filter results to this author.

    Returns:
        A list of quote dicts.
    """
    with _get_connection() as conn:
        if author_filter:
            rows = conn.execute(
                "SELECT * FROM quotes WHERE author = ? ORDER BY created_at DESC LIMIT ?",
                (author_filter, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM quotes ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [_row_to_dict(row) for row in rows]


def toggle_favorite(quote_id: int) -> dict:
    """
    Toggle the is_favorite flag for a given quote.

    Args:
        quote_id: The id of the quote to toggle.

    Returns:
        The updated quote dict.

    Raises:
        ValueError: If no quote exists with the given id.
    """
    with _get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM quotes WHERE id = ?", (quote_id,)
        ).fetchone()
        if row is None:
            raise ValueError(f"Quote with id {quote_id} not found")

        new_value = 0 if row["is_favorite"] else 1
        conn.execute(
            "UPDATE quotes SET is_favorite = ? WHERE id = ?",
            (new_value, quote_id),
        )
        conn.commit()

        updated = conn.execute(
            "SELECT * FROM quotes WHERE id = ?", (quote_id,)
        ).fetchone()
        return _row_to_dict(updated)


def delete_quote(quote_id: int) -> bool:
    """
    Delete a quote by its id.

    Args:
        quote_id: The id of the quote to delete.

    Returns:
        True if a row was deleted, False otherwise.
    """
    with _get_connection() as conn:
        cursor = conn.execute("DELETE FROM quotes WHERE id = ?", (quote_id,))
        conn.commit()
        return cursor.rowcount > 0


def get_authors() -> list[str]:
    """
    Return a sorted list of distinct authors in the database.

    Returns:
        A list of author name strings.
    """
    with _get_connection() as conn:
        rows = conn.execute(
            "SELECT DISTINCT author FROM quotes ORDER BY author"
        ).fetchall()
        return [row["author"] for row in rows]


def clear_history() -> bool:
    """
    Delete every quote in the database.

    Returns:
        True after successful deletion.
    """
    with _get_connection() as conn:
        conn.execute("DELETE FROM quotes")
        conn.commit()
        return True
