# B Academia web app (React + TypeScript)

Where academies sign in. Super Admins use the Django panel at http://localhost:8000/panel/.

    npm install
    npm run dev       # http://localhost:5173, needs Django running on port 8000
    npm run build
    npm test          # unit tests
    npm run e2e       # live class in real Chrome windows, see ../docs/liveclass/LOCAL_SETUP.md

`/api` is passed on to Django, so there is no CORS to set up. Use `API_URL` for another address.

| Folder | Holds |
|---|---|
| `src/app` | Start-up |
| `src/routes` | Every screen and the permission it needs |
| `src/features` | The screens, by area |
| `src/components` | Shared parts: `DataList` (all lists), `Form`, `Shell`, `nav` (the menu) |
| `src/lib/rtc` | Live classroom connections (`../docs/liveclass/SFU_DESIGN.md`) |
| `src/lib` | API client, Redux store, sign-in session, formatting |

The book reader needs `/pdfjs/` (fonts and picture decoders). `npm run dev` and `npm run build` copy it from
`pdfjs-dist`; serve `.wasm` files as `application/wasm`.

In production, set `WEB_URL` in Django's environment: invite and password emails link to it.
