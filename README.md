# The Invoice That Almost Got Paid: Shirisha Nenta

SmartDocs is a web tool where an accounts clerk uploads a supplier invoice, sees the extracted fields, and can tell whether it passed the checks or needs a human look.

- **Live app:** https://smartdocs-invoice-seven.vercel.app/ (create an account to try it)
- **API:** https://smartdocs-invoice.onrender.com/api/ (needs sign-in; the free server takes a while to wake up)
- [Questions & Assumptions](QUESTIONS_AND_ASSUMPTIONS.md)
- [Verification log](VERIFICATION_LOG.md)

## The problem, in my words

A council accounts team receives hundreds of supplier invoices a week as PDFs and scans, and retypes them into a payment system. Retyping causes mistakes, and one invoice was paid twice. The tool should save the typing without asking the clerk to trust the AI blindly: it extracts the fields, checks them with ordinary code, and says why something needs attention. It never approves a payment.

## Questions I asked (and the answers), and questions I'd still ask

I had no contact with the council, so there are no answers. The questions and the assumption I made for each are in [QUESTIONS_AND_ASSUMPTIONS.md](QUESTIONS_AND_ASSUMPTIONS.md).

## Assumptions I made

- Uploads are PDF, JPG or PNG, up to 10 MB, one invoice per file.
- A duplicate is the same vendor name and invoice number.
- "Validation passed" means the checks found nothing. It is not payment approval.
- All test invoices are made up, apart from one retail receipt used for a manual check (not in the repository).

## What I built and how to run it

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS (Vercel) |
| Backend | Django, Django REST Framework (Render) |
| Database | PostgreSQL |
| AI extraction | Google Gemini (`gemini-3.5-flash-lite`) |

**How it works**

1. Digital PDFs: the text is read locally (PyMuPDF) and sent to Gemini.
2. Scans and images: the file itself is sent to Gemini.
3. Gemini returns JSON in a fixed schema. The prompt tells it not to guess and to ignore instructions inside the document.
4. Code, not the AI, checks required fields, arithmetic (including discounts, round-off and tax-inclusive prices) and duplicates. For digital PDFs it also checks that the invoice number, total and discount appear in the text.
5. The clerk can compare with the original, correct values, retry a failed extraction and mark the invoice as reviewed.

**Design choices**

- The AI only extracts; rules decide the status, so every flag has a reason the clerk can read.
- Each account sees only its own invoices and files.
- A copy of each upload is kept in PostgreSQL, because Render's free disk is wiped on redeploy. This is simple but does not suit large volumes.
- Gemini reads scans directly, so no OCR program is needed on the server.

### Run locally

Needs Python 3.12+, Node.js, PostgreSQL (or `docker compose up -d` in `backend/`) and a Gemini API key.

Create `backend/.env`:

```env
SECRET_KEY=your-django-secret-key
DEBUG=True
DB_NAME=your-database-name
DB_USER=your-database-user
DB_PASSWORD=your-database-password
DB_HOST=localhost
DB_PORT=5432
GEMINI_API_KEY=your-gemini-api-key
```

Backend (http://127.0.0.1:8000):

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Frontend (http://localhost:5173), in another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend uses `http://127.0.0.1:8000/api` unless `VITE_API_BASE_URL` is set.

Tests (Gemini is mocked): `python manage.py test`

### Deployment

- **Vercel:** root directory `frontend`, `VITE_API_BASE_URL=https://smartdocs-invoice.onrender.com/api`
- **Render:** root directory `backend`; build `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`; start `gunicorn config.wsgi:application`; set `DATABASE_URL`, `SECRET_KEY`, `GEMINI_API_KEY`, `CORS_ALLOWED_ORIGINS`

## How I checked it works

61 automated tests, plus made-up invoices run through the real Gemini API and checks on the live site. Details, including what went wrong, are in [VERIFICATION_LOG.md](VERIFICATION_LOG.md).

## Known limits

**Accuracy**

- A blurry or very small image can be misread and still show "Validation passed". Scans have no text to cross-check, so always compare them with the original.
- Duplicates are missed if the number or vendor name is typed differently (`SS-1001` / `SS 1001`, `Ltd` / `Ltd.`).
- Duplicates are only checked within one account, so two clerks uploading the same invoice are not warned.
- One invoice per file; multi-invoice scans are not split.

**Security**

- Anyone can create an account on the public link, and their uploads use the project's Gemini quota.
- Sign-in attempts are rate limited; uploads are not.
- No email verification, password reset, roles or full audit trail.
- The sign-in token is kept in browser `localStorage` and expires after 7 days.
- Scans, images and PDF text are sent to Google Gemini. Its data terms must be checked before real council invoices are used.
- Do not upload real or confidential invoices to the demo.

**Hosting**

- Free hosting sleeps when idle, and free databases are time-limited.
- Files uploaded before the database copy was added may be gone.

## How I used AI tools

- **Claude (Claude Code):** wrote most of the code, including the frontend, APIs, validation, sign-in and tests; debugged deployment; ran the verification; drafted these documents.
- **ChatGPT:** understanding the requirements, planning and drafting.
- **Google Gemini:** used inside the app to extract invoice data.

I set the requirements, tried the application, reported what failed and decided what to change.



## What I'd do next with more time

1. Send every scan and image to human review.
2. Match duplicates across all clerks, ignoring punctuation, and also compare amount and date.
3. Show per-field confidence next to the original document.
4. Restrict sign-up to council staff and add roles and an audit trail.
5. Move files to object storage; add pagination and upload rate limits.
6. Export reviewed invoices to the payment system, with a separate approval step.

## Demo: https://drive.google.com/file/d/1Nu2QeaYNklHx6z9wkyYXb1BxQG-5hSOR/view?usp=drive_link
