# Video Memento by Tadhana

Booth-based digital video guestbook prototype.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the local Vite URL and allow camera and microphone access. Camera access requires HTTPS or localhost.

## Prototype v0.1 features

- Welcome screen and guest name entry
- Wedding, birthday, anniversary, corporate, and reunion prompt templates
- Free-form message option
- Browser camera and microphone preview
- 60-second maximum recording
- Video preview and retake
- Local submission log and event settings

## Important limitations

This is a front-end prototype. Video is recorded using the browser MediaRecorder API and held temporarily in browser memory. It is not uploaded to cloud storage. The submission log stores metadata only in localStorage on the current browser. Download a video from the preview screen if you want to keep a local copy. This is not yet suitable for paid/live event deployment.

## Next milestone

Add Supabase authentication, event records, private video storage, secure admin access, upload retry/recovery, and retention controls before production use.
