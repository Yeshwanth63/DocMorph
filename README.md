# PDF → Word Converter

A full-stack web application that converts PDF files to editable Word (.docx) documents — preserving text, tables, images, alignment, headings, and spacing. No data is stored; everything is processed in-memory.

---

## Tech Stack

![Tech Stack](assets/tech-stack.svg)

---

## App Preview

![App Preview](assets/app-preview.svg)

---

## Project Structure

```
pdf-to-word-converter/
├── backend/
│   ├── app.py                 # Flask API server
│   └── requirements.txt       # Python dependencies
├── frontend/
│   ├── public/
│   │   └── index.html         # HTML entry point
│   ├── src/
│   │   ├── App.js             # Main React component
│   │   ├── index.js           # React entry point
│   │   └── index.css          # Global styles
│   └── package.json           # Node dependencies
├── assets/
│   ├── tech-stack.svg         # Architecture diagram
│   └── app-preview.svg        # UI preview image
├── .gitignore
└── README.md
```

---

## Prerequisites

Make sure you have these installed on your system:

| Tool       | Version  | Check command        |
|------------|----------|----------------------|
| **Python** | 3.8+     | `python --version`   |
| **Node.js**| 16+      | `node --version`     |
| **npm**    | 8+       | `npm --version`      |

---

## How to Run

### Step 1 — Clone the repo

```bash
git clone https://github.com/YOUR_USERNAME/pdf-to-word-converter.git
cd pdf-to-word-converter
```

### Step 2 — Start the Backend (Flask API)

Open **Terminal 1**:

```bash
# Go into the backend folder
cd backend

# (Recommended) Create a virtual environment
python -m venv venv

# Activate it
# On macOS/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Install Python dependencies
pip install -r requirements.txt

# Start the Flask server
python app.py
```

You should see:

```
 * Running on http://127.0.0.1:5000
```

> **Leave this terminal running.** The backend must stay active while using the app.

### Step 3 — Start the Frontend (React App)

Open **Terminal 2** (keep the backend running in Terminal 1):

```bash
# Go into the frontend folder
cd frontend

# Install Node dependencies
npm install

# Start the React dev server
npm start
```

You should see:

```
Compiled successfully!
Local: http://localhost:3000
```

Your browser should automatically open `http://localhost:3000`.

### Step 4 — Use the App

1. **Open** your browser at `http://localhost:3000`
2. **Drag and drop** a PDF file (or click to browse)
3. **Wait** for the conversion to complete
4. **Click** "Download .docx" to save your Word document

The output file will have the **same name** as the input (e.g., `report.pdf` → `report.docx`).

---

## Quick Start (TL;DR)

```bash
# Terminal 1 — Backend
cd backend
pip install -r requirements.txt
python app.py

# Terminal 2 — Frontend
cd frontend
npm install
npm start
```

Then open http://localhost:3000 in your browser.

---

## What Gets Preserved

| Feature            | Status |
|--------------------|--------|
| Text (bold/italic) | ✅     |
| Font sizes         | ✅     |
| Headings (H1–H3)  | ✅     |
| Left alignment     | ✅     |
| Center alignment   | ✅     |
| Right alignment    | ✅     |
| Justify alignment  | ✅     |
| Indented text      | ✅     |
| Tables with grids  | ✅     |
| Images (embedded)  | ✅     |
| Page breaks        | ✅     |
| Special characters | ✅     |
| Paragraph spacing  | ✅     |

---

## Configuration

### Change the backend port

In `backend/app.py`, change the last line:

```python
app.run(host='0.0.0.0', port=5000)  # Change 5000 to any port
```

Then update `API_URL` in `frontend/src/App.js`:

```javascript
const API_URL = "http://localhost:YOUR_PORT";
```

### Change max file size

In `backend/app.py`:

```python
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # Change 50 to desired MB
```

---

## API Reference

| Method | Endpoint   | Description                                  |
|--------|------------|----------------------------------------------|
| GET    | `/`        | Health check — returns `{ status: "ok" }`    |
| POST   | `/convert` | Upload PDF (multipart `file`), receive .docx |

### Example with cURL

```bash
curl -X POST -F "file=@document.pdf" http://localhost:5000/convert --output document.docx
```

---

## Troubleshooting

| Problem                          | Solution                                                     |
|----------------------------------|--------------------------------------------------------------|
| "Cannot connect to the server"   | Make sure Flask is running in Terminal 1 on port 5000        |
| CORS errors in browser console   | The backend handles CORS automatically — restart Flask       |
| "Module not found" in Python     | Run `pip install -r requirements.txt` inside `backend/`      |
| "Module not found" in React      | Run `npm install` inside `frontend/`                         |
| Blank page in browser            | Check the browser console for errors (F12 → Console tab)     |
| Large PDF takes too long         | PDFs over 20 pages may take 10–30 seconds — this is normal  |

---

## License

MIT
