# Video Memento Highlights

Cross-platform desktop production workspace for One Tadhana's Video Memento service. This application is intentionally isolated under `/highlights` so the existing browser-based Video Memento Booth and its Vercel deployment remain unchanged.

## Current MVP foundation

- Electron desktop shell for macOS and Windows
- React + Vite production interface
- Local workspace selection, including external drives
- Event project creation with a self-contained folder structure
- Local JSON project metadata
- Multi-file video import (WebM, MP4, MOV, M4V, MKV)
- Originals copied into the project; source files are never moved or overwritten
- Clip inclusion/exclusion and guest-name / prompt / editor-note metadata
- Background music file selection
- Project folder open action

## Requirements

- Node.js 20 LTS recommended
- npm
- macOS or Windows for desktop packaging

## Run the desktop app in development

From this directory:

```bash
npm install
npm run electron:dev
```

## Build the interface

```bash
npm run build
```

## Package installers

On macOS:

```bash
npm run desktop:dist
```

On Windows:

```bash
npm run desktop:dist
```

Build each platform on its native operating system for the most reliable installer output. macOS signing/notarization and Windows code signing are not configured in this initial scaffold.

## Event project structure

Each event project is created as its own folder:

```
OTX-YYYYMMDD-EVENT/
  project.json
  01-ORIGINALS/
  02-WORKING/
    thumbnails/
  03-MUSIC/
  04-BRANDING/
  05-EDIT/
  06-RENDERS/
  07-DELIVERY/
```

## Next MVP milestones

1. CSV guest-index matching and media metadata validation.
2. Video playback, duration probing, and non-destructive trim controls.
3. Montage sequence editor and saved edit decision list.
4. FFmpeg render pipeline (H.264/AAC MP4, 1080p).
5. Music ducking, opening/closing cards, render validation, and delivery checklist.

## Privacy and rights

Keep original recordings in the event project and do not modify them. Only use background music with documented rights for the intended synchronization, commercial use, and distribution. The client supplying a track does not by itself establish those rights.
