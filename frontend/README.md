# SIPIAS Frontend

## Development

1. Start the backend and database as described in the [main README](../README.md).
2. In `frontend`, run `npm ci` and `npm run dev`.
3. Open the address shown by Vite. The development server proxies `/auth` to `http://localhost:3000`.

## Structure

- `src/App.jsx` and `src/routes.js`: application setup and navigation.
- `src/auth/`: session state, authentication and route protection.
- `src/components/`: shared elements and the signed-in layout.
- `src/pages/PageName/`: one folder for each page component.
- `src/styles/`: global, login and signed-in area styles.
- `public/images/`: images served directly by Vite.

To use a backend at another address, set `VITE_API_URL` (for example, `http://localhost:3000`) before starting or building the frontend. In production, serve `index.html` as the fallback for internal routes and proxy `/auth` to the backend, or configure `VITE_API_URL` and CORS.

The token and public user details are stored in `sessionStorage` until the tab closes or the session expires. Refreshing the page keeps the session in that tab. Signing out calls `POST /auth/logout` before clearing local session state. Frontend role checks control navigation; future data endpoints must also validate sessions and permissions on the backend.

The requests, team and administration pages are initial visual placeholders. The New request page outlines the planned flow but cannot submit requests until an endpoint exists. My profile displays the public user details returned at login, and Help explains how to use the platform. Older Portuguese URLs redirect to their English equivalents.

The animated tickets on the login page are visual examples and do not call the API. The login background image (`public/images/office-background.png`) was generated as a conceptual scene and does not depict real premises.
