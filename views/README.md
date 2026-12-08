# ent-react / views

React + Vite + Tailwind CSS frontend for the Express backend one folder up.

## Scripts

```bash
npm install
npm run dev       # http://localhost:5173, proxies to the backend
npm run build     # output in dist/, served by Express
npm run lint
```

## Environment

| Variable | Used for |
| --- | --- |
| `VITE_API_BASE_URL` | API base path, default `/api` |
| `VITE_BACKEND_URL` | dev server proxy target |

## Structure

```
src/
  app/            store, root reducer and saga, providers
  api/            axios instance, interceptors, endpoints, services
  features/       auth, users (HR + permissions), dashboard, master,
                  files, management, marketing, sales, lookups
  components/     common, layouts, feedback, tracking, team
  routes/         routes, protected route, menu and permission config
  hooks/ utils/ validations/ styles/ assets/
```

## State

- **Redux + saga** holds shared data: session, employee list, states and cities.
- **Local hooks** (`useAsync`, `useForm`, `useAction`) handle page data and forms.

## Adding a page

1. Add the endpoint to `api/apiEndpoints.js` and a method to the matching service.
2. Create the page under `features/<area>/pages/`.
3. Register it in `routes/AppRoutes.jsx`.
4. To show it in the sidebar, add it to `routes/routeConfig.js`. The key must match the stored user permission.

Theme colours are defined in `styles/variables.css`; shared classes (`card`, `btn`, `input`, `table`) in `styles/index.css`.
