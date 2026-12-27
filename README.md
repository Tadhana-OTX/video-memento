# My Video Memento by Tadhana

A mobile-first, 90s-retro video guestbook. The first cloud-enabled pilot is configured for the Johnnie Walkers Christmas Reunion.

## What this MVP includes

- Mobile-first guest flow designed for typical 360–430 px phone screens.
- Event-specific loading through a QR-friendly URL parameter.
- Guest name, recording consent, and event prompts loaded from Supabase.
- Front/rear camera selection and microphone capture.
- Portrait video output with Johnnie @ 30 opening card, guest-name lower third, and closing card.
- 60 seconds of speaking time, with title cards outside the speaking timer.
- Preview and retake before submission.
- Upload to the private `memento-videos` bucket, followed by submission metadata in `memento_submissions`.
- Clear confirmation that the organizer reviews the collection before anything is shared.

## Run locally

Requires Node.js 18 or newer.

1. Copy `.env.example` to `.env.local`.
2. Install dependencies and start Vite:

```bash
npm install
npm run dev
```

Open the Vite URL on the same device and allow camera and microphone access.

Camera access requires HTTPS or localhost. To test on actual phones, deploy the app to an HTTPS host such as Vercel, then open the event URL on the phone.

## Johnnies pilot link

Use this query parameter with the deployed app URL:

```
?event=johnnies-christmas-reunion
```

Example format:

```
https://YOUR-DEPLOYED-APP-URL/?event=johnnies-christmas-reunion
```

The event record is seeded in Supabase as a live event with five reunion prompts and a 60-second speaking limit.

## Supabase configuration

The frontend uses the project's publishable key only. Never put a Supabase `service_role` key or secret key in this app, a Vite environment variable, or any browser code.

Required environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The videos are stored in the private `memento-videos` bucket. Guests cannot browse or download other submissions. Each successful upload creates a pending submission record for the event team.

## Important pilot limitations

- This is the guest-facing recording and submission MVP. The authenticated operator review dashboard and client-review workflow are not part of this build yet.
- The client-facing gallery is not public and must not be enabled until the event organizer has reviewed the collection.
- Use a reliable Wi-Fi connection and keep a separate event-day fallback recording device available.
- Test at least one complete upload on the actual phone models and network that will be used at the event before inviting guests.
- A browser tab must remain open until the upload and submission confirmation finish.

## Privacy

Guests must actively consent before proceeding. Videos remain in private storage and are not made public by this app. The event organizer receives the collection for review before any release or sharing.
