# Deployment

The application is a static site. There is no API, database, secret or server-side inference. The
only runtime assets are the HTML/JS/CSS bundle, the ONNX model, the WebAssembly runtime and the
example images.

## Local production preview

```bash
cd web
npm ci
npm run build
npm run preview
# http://localhost:4173
```

`npm run dev` is the hot-reload development server on port 5173.

## GitHub Pages (primary)

1. Push the repository to GitHub.
2. Open **Settings → Pages → Build and deployment** and select **GitHub Actions**.
3. Push to `main` or run the `Deploy to GitHub Pages` workflow manually.

The workflow `.github/workflows/deploy-pages.yml` builds `web/` and sets:

```text
VITE_BASE=/<repository-name>/
VITE_REPO_URL=https://github.com/<owner>/<repository>
```

This is required for a project site such as `https://owner.github.io/repository/`. If you use a
custom domain or a user site (`https://owner.github.io/`), change `VITE_BASE` to `/`.

### Verify the deployment

- `https://<owner>.github.io/<repository>/` should return 200.
- The browser console should show no errors.
- The status badge in the hero should reach **Model ready** (or **Modelo listo** in Spanish).
- Selecting **Slab** should return **Avalanche signature detected** with a slab type.
- Switching the header to **ES** should translate the interface; the moon/sun control should switch
  themes; `A−` / `A+` should resize the root font and survive a reload.
- The Network panel should show one 24 MB `.onnx` request and one 14 MB `.wasm` request on first
  load; subsequent loads are cached.
- After the service worker installs, enabling **Offline** in DevTools and reloading should still
  reach **Model ready** and allow inference. The service worker and manifest require HTTPS (or
  localhost), which GitHub Pages and Cloudflare Pages provide.

## Cloudflare Pages (optional)

- Framework preset: none / Vite.
- Root directory: `web`.
- Build command: `npm run build`.
- Build output: `web/dist`.
- Environment: `VITE_BASE=/`, `VITE_REPO_URL=https://github.com/<owner>/<repository>`.

Cloudflare Pages lets you add COOP/COEP headers, which enables multi-threaded WebAssembly:

```text
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

GitHub Pages does not allow custom headers. The app detects the missing cross-origin isolation and
uses a single WASM thread, which works correctly but is slower on large images.

## Why static hosting

| Option | First load | Cold start | Memory limit | Cost |
|---|---|---|---|---|
| GitHub Pages / CDN + browser ONNX | ~38 MB | none (CDN) | client device | free |
| Render free + PyTorch | small HTML | ~1 min after 15 min idle | 512 MB (tight for PyTorch) | free |
| Cloud Run + PyTorch | small HTML | seconds | 512 MB–4 GB | free tier + billing account |

The browser path avoids the 512 MB constraint and the sleep cycle. The trade-off is the first model
download. The model and WASM are cacheable; the page itself is under 1 MB.

## Caching, offline and model updates

The PWA service worker precaches the app shell, ONNX model, WebAssembly runtime, metadata and
examples. `registerType: "autoUpdate"` activates a new worker after a deploy and removes stale
precache entries. Visitors need one online visit after an update before the new version is cached.

The model filename is stable (`avalanche_resnet50_int8.onnx`). If you replace the model without
changing the filename, Workbox still sees a new revision hash and refreshes it. For a manual CDN
setup, purge the cache after deploying. The current model card includes the SHA-256 of the int8
artifact. Verify it after an update:

```bash
shasum -a 256 web/public/models/avalanche_resnet50_int8.onnx
```

## Troubleshooting

**The model never becomes ready.** Check the Network panel for a 404 on
`models/avalanche_resnet50_int8.onnx` or `ort/ort-wasm-simd-threaded.wasm`. The `VITE_BASE` value
must match the deployment path.

**The page works locally but not on Pages.** A project site needs the repository name in the base
path. The provided workflow does this automatically; a manual `npm run build` does not.

**`WebAssembly.instantiate` or MIME errors.** The host must serve `.wasm` as `application/wasm`.
GitHub Pages and Cloudflare Pages do this by default.

**Out of memory on an old phone.** The first load is about 38 MB. Use a smaller model, quantize
further, or keep the demo on desktop. The current int8 model is already the smallest tested
artifact.

**The model is slow.** GitHub Pages cannot enable cross-origin isolation, so ONNX Runtime Web uses
one thread. Cloudflare Pages with COOP/COEP headers enables multi-threading. The first inference
also includes model compilation and is slower than subsequent runs.

## Security and privacy

- No image is uploaded; there is no server endpoint.
- No cookies, analytics or third-party scripts are used by the app.
- The app does not store images in `localStorage` or IndexedDB.
- The optional GitHub star counter requests the public GitHub API. It sends no image data and is
  hidden when the repository has zero stars; only preferences (language, theme, font size) are
  stored locally.
- The dataset and example images are served as static files under the dataset license.

## Rollback

Pages deployments are immutable. Re-run the workflow from an earlier commit, or revert the
offending commit on `main`. The model is part of the repository, so a rollback restores both code
and artifact.
