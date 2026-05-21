# QuoteForge — Inspirational Quote Generator

A full-stack random quote generator that fetches inspirational quotes from an external API, displays them with a premium UI, and saves them to a database with full history management.

![Python](https://img.shields.io/badge/Python-FastAPI-009688?style=for-the-badge&logo=fastapi)
![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?style=for-the-badge&logo=sqlite)
![JavaScript](https://img.shields.io/badge/Frontend-JavaScript-F7DF1E?style=for-the-badge&logo=javascript)

## ✨ Features

- **Random Quote Generation** — Fetches from ZenQuotes API with 50+ built-in fallback quotes
- **Quote History** — All quotes auto-saved to SQLite with timestamps
- **Favorites System** — Mark and filter favorite quotes
- **Copy & Share** — One-click copy or native share dialog
- **Filter by Author** — Dropdown filter for browsing by author
- **Dark/Light Mode** — Theme toggle with localStorage persistence
- **Delete & Clear** — Remove individual quotes or clear entire history
- **Responsive Design** — Works on desktop, tablet, and mobile

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python FastAPI |
| Database | SQLite |
| External API | ZenQuotes |

## 🚀 Getting Started

### Prerequisites
- Python 3.10+

### Installation

```bash
# Clone the repository
git clone https://github.com/YourUsername/Quote-Generator-with-History.git
cd Quote-Generator-with-History

# Install dependencies
pip install fastapi uvicorn requests

# Start the server
cd backend
python -m uvicorn main:app --reload --port 8000
```

Open **http://localhost:8000** in your browser.

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/quote` | Fetch a new random quote |
| GET | `/api/history` | Get saved quote history |
| GET | `/api/authors` | List all distinct authors |
| PATCH | `/api/quote/{id}/favorite` | Toggle favorite status |
| DELETE | `/api/quote/{id}` | Delete a specific quote |
| DELETE | `/api/history` | Clear all history |

## 📁 Project Structure

```
├── backend/
│   ├── main.py           # FastAPI application & routes
│   ├── database.py       # SQLite database module
│   └── requirements.txt  # Python dependencies
└── frontend/
    ├── index.html        # Main HTML page
    ├── style.css         # Design system & styles
    └── script.js         # Frontend logic & API integration
```

## 📝 License

This project is open source and available under the [MIT License](LICENSE).
