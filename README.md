# Eloquence 90

A 90-day programme for speaking and writing superior English. Every day has six missions: words of the day, an eloquence lesson, an upgrade drill, shadowing a speaker, a one-minute speaking challenge and a writing task. It also has a conversation partner, flashcards with spaced repetition, streaks, levels and a progress journey.

It is one web page (`public/index.html`) plus one small server function (`api/coach.js`) for the AI coach.

## What works where

| Feature | Your own website | Without the coach key | Claude artifact link |
|---|---|---|---|
| All 90 days of lessons, words, drills | Yes | Yes | Yes |
| Saves progress and resumes where you left off | Yes, on that device | Yes | Yes, in the Claude account |
| Install on phone home screen, works offline | Yes | Yes | No |
| Speaking with the microphone | Chrome, Edge, Safari | Chrome, Edge, Safari | Chrome and the Claude desktop app |
| AI coach and conversation partner | Yes | No (everything else still works) | Yes |

## Put it online (free, about 10 minutes)

The easiest host is **Vercel**. It serves the app and runs the coach function.

1. Put this folder in a GitHub repository.
2. Go to [vercel.com](https://vercel.com), sign in with GitHub, choose **Add New → Project**, pick the repository and press **Deploy**. No build settings are needed: `vercel.json` already points at `public/`.
3. Your app is now live at an address like `https://your-app.vercel.app`. Everything except the AI coach works already.
4. To switch on the coach, get an API key from the [Claude Console](https://platform.claude.com) (API keys). In Vercel, open **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` with your key, then **Redeploy**.
5. In the Claude Console, set a **monthly spend limit**, so a busy day can never surprise you.

Every push to GitHub updates the site automatically.

### Coach settings (optional environment variables)

| Name | Default | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | (none) | Required for the coach. |
| `COACH_MODEL` | `claude-opus-5-6` | The Claude model the coach uses. |
| `COACH_EFFORT` | `low` | `low` gives fast replies; `medium` or `high` think longer. |
| `COACH_LIMIT_PER_HOUR` | `60` | Coach requests allowed per visitor per hour. |
| `ALLOWED_ORIGIN` | (none) | Your site address, e.g. `https://your-app.vercel.app`. Stops other websites from using your coach. |

**Cost.** You pay for coach requests on your API key. With the default model, one coach reply costs roughly 1–2 US cents. `claude-haiku-5-5` costs far less per request if you want to cut costs; try it and compare the feedback quality. Claude Opus 5.6 requires your organization to have 30-day data retention (the standard setting).

**Abuse protection.** The coach only accepts English-learning tasks, caps the prompt size and limits requests per visitor. The per-visitor limit is counted separately on each server instance, so treat it as a speed bump and keep the spend limit from step 5.

## Install it like an app

- **Android / Chrome / Edge:** press **Install app** at the top of the page, or use the browser menu → Install.
- **iPhone / iPad:** open the site in Safari → Share → **Add to Home Screen**.

It then opens full screen with its own icon and works offline (the coach needs a connection).

## How progress is saved

Progress, drafts and the mission you had open are saved automatically in the browser on that device, so closing and reopening carries on exactly where you stopped. To move to another device, open **Journey → Backup → Copy my progress**, then paste it into **Restore** on the new device.

Automatic sync across devices needs user accounts and a database, for example Supabase. That would be the next step if many people use it.

## Run it on your computer

```bash
npm install
npm i -g vercel
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
vercel dev       # opens http://localhost:3000
```

Without Vercel, any static server that serves `public/` runs the app; only the coach is missing.

## Other hosts

`public/` is a plain static site, so GitHub Pages, Netlify or Cloudflare Pages can serve it too. Only `api/coach.js` is written for Vercel; on another host, port that one function (it is about 100 lines) or leave the coach off.

## The Claude artifact version

The same page also runs as a Claude artifact, where progress is saved to each person's Claude account and the coach uses their own Claude plan. To make that copy, run `npm run artifact`; it removes the website-only line from the page and writes `artifact.html`.

## Privacy

Speech-to-text uses the browser's built-in recognition (Chrome sends the audio to Google to transcribe it). Text sent to the coach is processed by Claude through your API key. Nothing else leaves the device: there are no accounts, analytics or cookies.

## Files

```
public/index.html            the whole app
public/manifest.webmanifest  makes it installable
public/sw.js                 offline support
public/icon*.png, icon.svg   app icons
api/coach.js                 AI coach (Vercel serverless function)
vercel.json                  hosting settings
```
