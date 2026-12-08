# ent-react

Express + Sequelize (MySQL) backend as ES modules, with a React (Vite) frontend in `views/`.

## Requirements

- Node.js 20.11 or newer
- MySQL

## Setup

```bash
cp .env.example .env     # skip if you already have a .env; then fill in the values
npm run setup            # installs backend + frontend and builds the frontend
npm start                # http://localhost:3000 (or PORT from .env)
```

`npm start` connects to whatever database `.env` points to. Check `DB_HOST` before running locally.

`AUDIENCE_LIST_ID` must be set or the server will not start.

## Development

Run these in two terminals:

```bash
npm run dev              # backend with auto-restart
npm run client:dev       # frontend on http://localhost:5173
```

The Vite dev server proxies `/api`, `/MyUploads` and `/Documents` to `VITE_BACKEND_URL` (see `views/.env.development`). If `PORT` is not 3000, update that value.

## Structure

```
app.js, bin/www.js    server entry
controllers/          request handlers
models/               Sequelize models
routes/               API routes
middleware/           authentication
public/               uploads and static JSON
views/                React app (see views/README.md)
```

## API

All endpoints are under `/api`. Everything except `/api/login` and `/api/logoutFromEverywhere` needs the login cookie.

| Prefix | Router | Area |
| --- | --- | --- |
| `/api` | `routes/EnT.js` | auth, session, companies, files, lookups |
| `/api/hr` | `routes/HR.js` | employees |
| `/api/management` | `routes/Mgmt.js` | hotels, vendors |
| `/api/marketing` | `routes/Marketing.js` | clients, campaigns, marketing team |
| `/api/sales` | `routes/Sales.js` | leads, quotations, sales team |

In production Express serves `views/dist`, so page URLs such as `/marketing/clients` work on the same origin.

## Known limitations

- **Email campaigns go to the whole Mailchimp audience**, not only the selected clients.
- Logging out from all devices does not invalidate tokens already issued, and tokens do not expire.
- Employee API responses include password hashes.
- Files under `/MyUploads` and `/Documents` are readable without logging in.
- Invoice "Save Draft" and "Send Email" are disabled: there is no backend endpoint for them.
- Some permission menu items (for example Recruitment, Attendance, Operations, Accounts) have no page yet.
- `whatsapp.js` is not connected to the app and its dependencies are not installed.
