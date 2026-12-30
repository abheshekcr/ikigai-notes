# Ikigai Notes

A calm, mobile-first, offline-ready notes app built around the four pillars of **Ikigai**:

1. **What I Love** — something that you love doing
2. **What I'm Good At** — something you are good at
3. **Paid For** — something you can get paid for
4. **People Want** — something people want

## Key Features
- **Interactive Ikigai Venn Map** showing live note counts across all 4 circles and overlaps.
- **Cross-Pillar Linking**: link any note to 2, 3, or all 4 circles to surface your *Passion*, *Mission*, *Profession*, *Vocation*, and *Ikigai Center*.
- **Automatic Theme Detector**: gently surfaces recurring words and tags that appear across multiple pillars.
- **Guided Reflection Prompts** inside every pillar with one-tap "Reflect".
- **Installable Phone App (PWA)** with custom icons, safe-area support, light/dark themes, and full offline support.
- **Private & Syncable**: notes save locally in your browser and can **auto-sync across laptop & phone** via a private (secret) GitHub Gist, plus one-tap Markdown export/share and JSON backup/import.

## Auto-Sync Between Laptop & Phone
1. Open **Sync & Backup** in the app on your laptop.
2. Tap **Create a GitHub token (`gist` scope)** — generate a token with only the **`gist`** checkbox selected.
3. Paste the token and tap **Connect & Sync** (creates a single secret Gist named `ikigai-notes-sync.json`).
4. Do the same on your phone with the same token — it automatically finds that Gist and merges notes from both devices.

Your token is stored only in each browser's `localStorage` and is never uploaded or included in JSON backups.

## Deploy to GitHub Pages
1. Push this folder to a GitHub repository (branch `main`).
2. In your repository on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions** (the included `.github/workflows/deploy.yml` handles it automatically) — or **Deploy from a branch** → `main` / `/ (root)`.
4. Open the published link on your phone: `https://<your-username>.github.io/<repo-name>/`

## Install on Your Phone
- **iPhone (Safari)**: open the GitHub Pages link → tap **Share** → **Add to Home Screen**.
- **Android (Chrome)**: open the GitHub Pages link → tap **⋮ Menu** → **Install app** (or **Add to Home screen**).
