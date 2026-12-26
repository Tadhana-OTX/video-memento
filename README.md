# Video Memento by Tadhana

A booth-based video guestbook. The Johnnie Walkers Christmas Reunion is the first celebration-edition pilot.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the Vite URL and allow camera and microphone access. Camera and folder access require HTTPS or localhost.

## Pilot features

- Johnnie Walkers Christmas Reunion event configuration and reunion prompts
- Guest name and guided prompt selection
- Branded video opening card, guest-name lower third, discreet watermark, and closing card
- 60 seconds of guest speaking time; title cards are additional
- Camera and microphone recording with video preview and retakes
- Local save to a user-selected event folder using the File System Access API in supported browsers
- Download fallback for browsers without folder access
- Local submission index and export

## Local storage notes

For the booth, use current Chrome or Edge on a laptop/desktop, open the app over HTTPS, connect the event USB drive or external SSD, then open Booth Control and choose the event folder. Keep the drive connected during the event.

The browser asks for folder access. Each confirmed video is written as a WebM file into that folder. If direct folder access is unavailable, the app downloads the file and the operator must move it into the event folder manually.

The browser's local submission index stores metadata only. It is not a backup of the videos. Export the index before closing the booth. Do not remove the drive while a save is in progress. Keep a second backup copy after the event.

## Recording format

The branded recorder currently exports WebM using the browser MediaRecorder API. MP4 export can be added in a later version. Test playback on the intended client devices before handing over the drive.

## Privacy

Record only with guests' knowledge and consent. The event operator should explain how recordings will be used and who will receive the drive.
