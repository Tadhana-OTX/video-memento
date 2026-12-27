import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, Clock3, Download, Heart, Image, Mic, RotateCcw, Settings2, ShieldCheck, Sparkles, Video, X } from "lucide-react";
import { DEFAULT_EVENT, EVENT_TEMPLATES } from "./data/templates";

const MAX_SECONDS = 60;
const STORAGE_KEY = "video-memento-submissions-v1";

function loadSubmissions() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function timeLabel(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function App() {
  const [screen, setScreen] = useState("welcome");
  const [event, setEvent] = useState(DEFAULT_EVENT);
  const [guestName, setGuestName] = useState("");
  const [question, setQuestion] = useState("");
  const [freeSpeak, setFreeSpeak] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_SECONDS);
  const [videoUrl, setVideoUrl] = useState("");
  const [submissions, setSubmissions] = useState(loadSubmissions);
  const [adminOpen, setAdminOpen] = useState(false);
  const [eventType, setEventType] = useState(DEFAULT_EVENT.type);
  const [eventTitle, setEventTitle] = useState(DEFAULT_EVENT.title);
  const [eventSubtitle, setEventSubtitle] = useState(DEFAULT_EVENT.subtitle);
  const [eventHosts, setEventHosts] = useState(DEFAULT_EVENT.hosts);
  const [facingMode, setFacingMode] = useState("user");
  const [toast, setToast] = useState("");
  const [recordStage, setRecordStage] = useState("ready");
  const [saveDirectoryName, setSaveDirectoryName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const cameraRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const blobRef = useRef(null);
  const durationRef = useRef(0);
  const canvasRef = useRef(null);
  const canvasStreamRef = useRef(null);
  const animationRef = useRef(null);
  const stageTimeoutRef = useRef(null);
  const stageRef = useRef("ready");
  const directoryRef = useRef(null);

  const template = EVENT_TEMPLATES[event.type] || EVENT_TEMPLATES.wedding;

  const stopTimer = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraReady(false);
  }, []);

  const discardPreview = useCallback(() => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl("");
    blobRef.current = null;
  }, [videoUrl]);

  useEffect(() => () => {
    stopTimer();
    if (stageTimeoutRef.current) window.clearTimeout(stageTimeoutRef.current);
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    if (canvasStreamRef.current) canvasStreamRef.current.getTracks().forEach((track) => track.stop());
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [stopTimer, videoUrl]);

  useEffect(() => {
    if (screen === "record" && cameraRef.current && streamRef.current && !videoUrl) {
      cameraRef.current.srcObject = streamRef.current;
      cameraRef.current.play().catch(() => {});
    }
  }, [screen, cameraReady, videoUrl]);

  const openCamera = async () => {
    setCameraError("");
    stopCamera();
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access needs HTTPS or localhost. Please open this app on a secure connection.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true }
      });
      streamRef.current = stream;
      setCameraReady(true);
      setScreen("record");
    } catch (error) {
      setCameraError(error.name === "NotAllowedError"
        ? "Camera or microphone permission was denied. Allow access in your browser settings and try again."
        : (error.message || "We couldn't access the camera. Check your device and try again."));
    }
  };

  const resetBooth = () => {
    stopTimer();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    stopCamera();
    discardPreview();
    setGuestName("");
    setQuestion("");
    setFreeSpeak(false);
    setSecondsLeft(MAX_SECONDS);
    setCameraError("");
    setScreen("welcome");
  };

  const chooseSaveFolder = async () => {
    setSaveError("");
    try {
      if (!window.showDirectoryPicker) {
        setSaveError("Direct folder saving is not available in this browser. Use Chrome or Edge on the booth computer.");
        return;
      }
      const handle = await window.showDirectoryPicker({ mode: "readwrite" });
      directoryRef.current = handle;
      setSaveDirectoryName(handle.name || "Selected event folder");
      setToast("Event folder is ready for recordings.");
    } catch (error) {
      if (error.name !== "AbortError") setSaveError(error.message || "Could not access the selected folder.");
    }
  };

  const drawTitleCard = (ctx, closing = false) => {
    const w = 1280;
    const h = 720;
    if (event.type === "reunion") {
      // Johnnie Walkers · Canva visual language: peach grid, maroon type, coral frame.
      ctx.fillStyle = "#efa56d"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#ffd09a"; ctx.lineWidth = 9;
      for (let x = 0; x <= w; x += 175) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 140) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.fillStyle = "#d95759"; ctx.fillRect(125, 125, 1030, 475);
      ctx.fillStyle = "#f8c27f"; ctx.fillRect(140, 140, 1000, 445);
      ctx.strokeStyle = "#d95759"; ctx.lineWidth = 8; ctx.strokeRect(140, 140, 1000, 445);
      ctx.textAlign = "center";
      ctx.fillStyle = "#861b4b"; ctx.font = "700 22px 'Space Grotesk',sans-serif";
      ctx.fillText(closing ? "THE JOHNNIES · ST. JOHN · CLASS OF 1996" : "FATHER SATURNINO URIOS UNIVERSITY", 640, 205);
      ctx.save(); ctx.translate(640, 300); ctx.rotate(-0.035);
      ctx.fillStyle = "#861b4b"; ctx.font = "700 76px 'Permanent Marker',sans-serif";
      ctx.fillText(closing ? "JOHNNIE @ 30!" : "JOHNNIE @ 30!", 0, 0); ctx.restore();
      ctx.fillStyle = "#861b4b"; ctx.font = "700 27px 'Space Grotesk',sans-serif";
      ctx.fillText(closing ? (guestName.trim() || "A fellow Johnnie") : "ONCE A JOHNNIE, ALWAYS A JOHNNIE!", 640, 365);
      ctx.fillStyle = "#861b4b"; ctx.font = "500 22px 'Space Grotesk',sans-serif";
      ctx.fillText(closing ? "Some things may have changed," : "ST. JOHN · CLASS OF 1996 · CHRISTMAS REUNION", 640, 445);
      ctx.fillStyle = "#861b4b"; ctx.font = "700 25px 'Space Grotesk',sans-serif";
      ctx.fillText(closing ? "but clearly we still know how to have fun!" : "DECEMBER 27, 2026", 640, 490);
      ctx.fillStyle = "#fff8e9"; ctx.fillRect(390, 520, 500, 48);
      ctx.fillStyle = "#861b4b"; ctx.font = "700 19px 'Space Grotesk',sans-serif";
      ctx.fillText(closing ? "A LITTLE MISCHIEF · A LOT OF MEMORIES" : "VIDEO MEMENTO · BY TADHANA", 640, 551);
      ctx.fillStyle = "#861b4b"; ctx.font = "700 18px 'Space Grotesk',sans-serif";
      ctx.fillText(closing ? "URIANS FOREVER" : "LEAVE A JOHNNIE MEMORY", 640, 650);
      return;
    }
    ctx.fillStyle = "#f3eee4";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#b49b73";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, w - 96, h - 96);
    ctx.strokeStyle = "#d4c5a9";
    ctx.lineWidth = 1;
    ctx.strokeRect(62, 62, w - 124, h - 124);
    ctx.textAlign = "center";
    ctx.fillStyle = "#8b7758";
    ctx.font = "500 17px 'DM Sans', sans-serif";
    ctx.fillText(closing ? "A MEMORY TO KEEP" : "A MESSAGE FROM", w / 2, 175);
    ctx.fillStyle = "#22211e";
    ctx.font = "500 57px 'Cormorant Garamond', Georgia, serif";
    const title = event.title || "A Celebration to Remember";
    ctx.fillText(title.length > 34 ? title.slice(0, 34) + "…" : title, w / 2, 275);
    ctx.fillStyle = "#8b7758";
    ctx.font = "italic 42px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(guestName.trim() || "A special guest", w / 2, 365);
    ctx.strokeStyle = "#b49b73";
    ctx.beginPath();
    ctx.moveTo(500, 415);
    ctx.lineTo(780, 415);
    ctx.stroke();
    ctx.fillStyle = "#383630";
    ctx.font = "500 23px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(closing ? "Thank you for being part of this story." : "A little piece of this celebration, remembered.", w / 2, 485);
    ctx.fillStyle = "#24231f";
    ctx.font = "500 18px 'DM Sans', sans-serif";
    ctx.fillText("VIDEO", w / 2, 575);
    ctx.fillStyle = "#24231f";
    ctx.font = "italic 48px 'Allura', cursive";
    ctx.fillText("memento", w / 2, 617);
    ctx.fillStyle = "#8b7758";
    ctx.font = "500 13px 'DM Sans', sans-serif";
    ctx.fillText("BY TADHANA", w / 2, 645);
  };

  const drawLiveFrame = (ctx, video, width, height) => {
    if (video && video.readyState >= 2) {
      const videoWidth = video.videoWidth || 1280;
      const videoHeight = video.videoHeight || 720;
      const scale = Math.max(width / videoWidth, height / videoHeight);
      const sw = width / scale;
      const sh = height / scale;
      const sx = (videoWidth - sw) / 2;
      const sy = (videoHeight - sh) / 2;
      ctx.save();
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
      ctx.restore();
    } else {
      ctx.fillStyle = "#292823";
      ctx.fillRect(0, 0, width, height);
    }
    const gradient = ctx.createLinearGradient(0, height - 175, 0, height);
    gradient.addColorStop(0, "rgba(18,17,15,0)");
    gradient.addColorStop(1, "rgba(18,17,15,.78)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, height - 175, width, 175);
    ctx.fillStyle = "#f3eee4";
    ctx.textAlign = "left";
    ctx.font = "500 15px 'DM Sans', sans-serif";
    ctx.fillText((event.title || "A Celebration").toUpperCase().slice(0, 58), 55, 62);
    ctx.fillStyle = "#f3eee4";
    ctx.font = "italic 39px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(guestName.trim() || "A special guest", 55, height - 68);
    ctx.textAlign = "right";
    ctx.fillStyle = "#e4d2ae";
    ctx.font = "italic 29px 'Allura', cursive";
    ctx.fillText("video memento", width - 55, height - 65);
    ctx.fillStyle = "#f3eee4";
    ctx.font = "500 10px 'DM Sans', sans-serif";
    ctx.fillText("BY TADHANA", width - 55, height - 43);
  };

  const saveRecordingToDrive = async (blob, filename) => {
    if (!directoryRef.current && window.showDirectoryPicker) {
      const handle = await window.showDirectoryPicker({ mode: "readwrite" });
      directoryRef.current = handle;
      setSaveDirectoryName(handle.name || "Selected event folder");
    }
    if (directoryRef.current) {
      const fileHandle = await directoryRef.current.getFileHandle(filename, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return "folder";
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return "download";
  };

  const finishWithClosingCard = () => {
    stopTimer();
    if (recorderRef.current?.state !== "recording" || stageRef.current === "outro") return;
    stageRef.current = "outro";
    setRecordStage("outro");
    if (stageTimeoutRef.current) window.clearTimeout(stageTimeoutRef.current);
    stageTimeoutRef.current = window.setTimeout(() => {
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    }, 2600);
  };

  const startRecording = async () => {
    if (!streamRef.current || !cameraRef.current) return;
    chunksRef.current = [];
    durationRef.current = 0;
    setSecondsLeft(MAX_SECONDS);
    setCameraError("");
    setSaveError("");
    try {
      await document.fonts?.ready;
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      canvasRef.current = canvas;
      const ctx = canvas.getContext("2d");
      stageRef.current = "intro";
      setRecordStage("intro");
      const paint = () => {
        if (stageRef.current === "intro") drawTitleCard(ctx, false);
        else if (stageRef.current === "outro") drawTitleCard(ctx, true);
        else drawLiveFrame(ctx, cameraRef.current, canvas.width, canvas.height);
        animationRef.current = requestAnimationFrame(paint);
      };
      paint();

      const canvasStream = canvas.captureStream(30);
      canvasStreamRef.current = canvasStream;
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...streamRef.current.getAudioTracks()
      ]);
      const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
        .find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(combinedStream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data?.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
        if (canvasStreamRef.current) canvasStreamRef.current.getTracks().forEach((track) => track.stop());
        canvasStreamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
        blobRef.current = blob;
        setVideoUrl(URL.createObjectURL(blob));
        setRecording(false);
        setRecordStage("ready");
        stopTimer();
        stopCamera();
        setScreen("preview");
      };
      recorder.start(250);
      setRecording(true);
      stageTimeoutRef.current = window.setTimeout(() => {
        stageRef.current = "live";
        setRecordStage("live");
        durationRef.current = 0;
        setSecondsLeft(MAX_SECONDS);
        timerRef.current = window.setInterval(() => {
          durationRef.current += 1;
          const remaining = Math.max(0, MAX_SECONDS - durationRef.current);
          setSecondsLeft(remaining);
          if (remaining === 0) finishWithClosingCard();
        }, 1000);
      }, 2600);
    } catch (error) {
      setCameraError(error.message || "Branded recording could not start in this browser.");
      setRecording(false);
      stageRef.current = "ready";
      setRecordStage("ready");
    }
  };

  const finishRecording = () => finishWithClosingCard();

  const retake = async () => {
    discardPreview();
    setSecondsLeft(MAX_SECONDS);
    await openCamera();
  };

  const downloadPreview = () => {
    if (!blobRef.current) return;
    const url = URL.createObjectURL(blobRef.current);
    const link = document.createElement("a");
    link.href = url;
    link.download = `video-memento-${guestName.trim().replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "greeting"}.webm`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const submitGreeting = async () => {
    if (!blobRef.current || saving) return;
    setSaving(true);
    setSaveError("");
    const sequence = String(submissions.length + 1).padStart(3, "0");
    const guestSlug = guestName.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "guest";
    const eventPrefix = event.title.toLowerCase().includes("johnnie walkers") ? "JW" : "VM";
    const filename = `${eventPrefix}-${sequence}-${guestSlug}.webm`;
    try {
      const saveMethod = await saveRecordingToDrive(blobRef.current, filename);
      const record = {
        id: globalThis.crypto?.randomUUID?.() || String(Date.now()),
        guestName: guestName.trim(),
        eventTitle: event.title,
        prompt: freeSpeak ? "A message from the heart" : question,
        createdAt: new Date().toISOString(),
        duration: durationRef.current,
        videoSize: blobRef.current.size,
        videoType: blobRef.current.type,
        filename,
        saveMethod
      };
      const next = [record, ...submissions];
      setSubmissions(next);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
      discardPreview();
      setGuestName("");
      setQuestion("");
      setFreeSpeak(false);
      setScreen("thanks");
    } catch (error) {
      if (error.name === "AbortError") setSaveError("Folder selection was cancelled. Your recording is safe here; try again when ready.");
      else setSaveError(error.message || "The recording could not be saved. Your preview is still available; please retry.");
    } finally {
      setSaving(false);
    }
  };

  const saveVideoLocally = () => {
    if (!blobRef.current) return;
    const url = URL.createObjectURL(blobRef.current);
    const a = document.createElement("a");
    a.href = url;
    a.download = `video-memento-${guestName.trim().replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "greeting"}.webm`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyEvent = (e) => {
    e.preventDefault();
    setEvent({ type: eventType, title: eventTitle.trim() || DEFAULT_EVENT.title, subtitle: eventSubtitle.trim(), hosts: eventHosts.trim() || "Our Celebrant" });
    setAdminOpen(false);
    resetBooth();
  };

  const exportList = () => {
    const columns = ["filename", "guestName", "eventTitle", "prompt", "createdAt", "duration", "videoSize", "saveMethod"];
    const quote = (value) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    const rows = [columns.join(","), ...submissions.map((item) => columns.map((key) => quote(item[key])).join(","))];
    const blob = new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "video-memento-guest-index.csv";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return <div className={`app-shell ${event.type === "reunion" ? "theme-reunion" : ""}`}>
    <header className="topbar">
      <button className="brand" onClick={resetBooth} aria-label="Return to welcome"><span className="brand-wordmark"><span className="brand-video">VIDEO</span><span className="brand-memento">memento</span><span className="brand-byline">by Tadhana</span></span></button>
      <div className="top-actions"><span className="booth-label"><i/> EVENT BOOTH EXPERIENCE</span><button className="icon-btn" onClick={() => setAdminOpen(true)} aria-label="Event settings"><Settings2 size={18}/></button></div>
    </header>

    <main className="main">
      {screen === "welcome" && <section className="welcome">
        <div className="welcome-copy">
          <span className="eyebrow">{event.type === "reunion" ? "FATHER SATURNINO URIOS UNIVERSITY · CLASS OF 1996" : "A PERSONAL VIDEO GUESTBOOK"}</span>
          <h1>{event.type === "reunion" ? <>Once a Johnnie,<br/>always a <em>Johnnie!</em></> : <>Some moments<br/>are meant to <em>stay.</em></>}</h1>
          <p>{event.type === "reunion" ? "Thirty years, countless stories. Come on, Johnnie—leave us a memory!" : "A message in your own voice. A memory they can return to."}</p>
          <h2>{event.type === "reunion" ? "The Johnnies · St. John" : event.hosts}</h2>
          <div className="event-meta">{event.title}{event.subtitle ? ` · ${event.subtitle}` : ""}</div>
          <button className="primary large" onClick={() => setScreen("guest")}>{event.type === "reunion" ? "Leave a Johnnie memory" : "Leave a video message"} <ArrowRight size={18}/></button>
          <div className="reassurance"><ShieldCheck size={15}/> Your message is a gift they can revisit.</div>
        </div>
        <aside className="keepsake">
          <div className="keepsake-top"><span>THE ART OF REMEMBERING</span><span>№ 01</span></div><div className="keepsake-photo"><div className="photo-mark">{event.type === "reunion" ? "JW" : "VM"}</div><span>{event.type === "reunion" ? "ST. JOHN · URIANS FOREVER" : "A MOMENT, HELD IN TIME"}</span></div><div className="keepsake-bottom"><strong>{event.type === "reunion" ? <>30 years later.<br/><em>Still up to no good.</em></> : <>For the moments<br/>that become <em>memories.</em></>}</strong><span>VIDEO MEMENTO · BY TADHANA</span></div>
        </aside>
      </section>}

      {screen === "guest" && <section className="flow narrow">
        <button className="back" onClick={resetBooth}><ArrowLeft size={16}/> Back to welcome</button>
        <span className="eyebrow">{event.type === "reunion" ? "ROLL CALL · ST. JOHN CLASS OF 1996" : "LET'S GET TO KNOW YOU"}</span><h1>{event.type === "reunion" ? <>Oi! Who's this<br/><em>troublemaker?</em></> : <>First, who's<br/><em>sending the love?</em></>}</h1>
        <p className="lead">{event.type === "reunion" ? "Name check, Johnnie. No aliases. We still remember everything." : "Tell us your name before you leave your message."}</p>
        <form onSubmit={(e) => { e.preventDefault(); if (guestName.trim()) setScreen("prompt"); }}>
          <label htmlFor="guestName">Your name</label><input id="guestName" autoFocus maxLength={80} placeholder="e.g. Alex Santos" value={guestName} onChange={(e) => setGuestName(e.target.value)}/>
          <button className="primary large" type="submit" disabled={!guestName.trim()}>Continue <ArrowRight size={18}/></button>
        </form>
        <p className="reassurance"><ShieldCheck size={15}/> Your name will be attached to your video greeting.</p>
      </section>}

      {screen === "prompt" && <section className="flow prompts">
        <button className="back" onClick={() => setScreen("guest")}><ArrowLeft size={16}/> Back</button>
        <span className="eyebrow">{template.eyebrow.toUpperCase()}</span><h1>{event.type === "reunion" ? <>Thirty years later.<br/><em>Spill the tea.</em></> : <>What would you<br/><em>like to share?</em></>}</h1>
        <p className="lead">{event.type === "reunion" ? "Pick a question. Blame your classmates. Tell the story." : "Choose a prompt to get started, or simply speak from the heart."}</p>
        <div className="prompt-list">
          {template.questions.map((item, index) => <button key={item} className={question === item ? "prompt selected" : "prompt"} onClick={() => { setQuestion(item); setFreeSpeak(false); }}><span>{String(index + 1).padStart(2, "0")}</span><b>{item}</b><i>{question === item && <Check size={16}/>}</i></button>)}
          <button className={freeSpeak ? "prompt selected" : "prompt"} onClick={() => { setQuestion(""); setFreeSpeak(true); }}><span><Heart size={15}/></span><b>I'll speak freestyle</b><i>{freeSpeak && <Check size={16}/>}</i></button>
        </div>
        <button className="primary large" disabled={!question && !freeSpeak} onClick={openCamera}>Continue to camera <ArrowRight size={18}/></button>
        {cameraError && <p className="error">{cameraError}</p>}
      </section>}

      {screen === "record" && <section className="record-page">
        <span className="eyebrow">{event.type === "reunion" ? "THE JOHNNIES · ON THE RECORD" : "YOUR MOMENT, YOUR MESSAGE"}</span><h1>{event.type === "reunion" ? <>Go on, Johnnie.<br/><em>Own the moment.</em></> : <>You're on <em>camera.</em></>}</h1>
        <p className="record-question">{freeSpeak ? "Speak from the heart." : question}</p>
        <div className="camera-frame">
          <video ref={cameraRef} autoPlay muted playsInline/>
          {!cameraReady && <div className="camera-placeholder"><Camera size={40}/><span>Preparing your camera…</span></div>}
          <div className={recording ? "rec-indicator live" : "rec-indicator"}><i/>{recordStage === "intro" ? "YOUR MOMENT BEGINS" : recordStage === "outro" ? "SAVING YOUR MEMORY" : recording ? "RECORDING" : "CAMERA READY"}</div>
          <div className="timer"><Clock3 size={15}/><b>{timeLabel(secondsLeft)}</b><small>REMAINING</small></div>
          <button className="flip" disabled={recording} title="Switch camera" onClick={() => { setFacingMode((v) => v === "user" ? "environment" : "user"); openCamera(); }}><RotateCcw size={17}/></button>
        </div>
        <div className="record-controls">
          {!recording ? <button className="record-btn" onClick={startRecording}><i/> Start recording</button> : <button className="stop-btn" onClick={finishRecording} disabled={recordStage !== "live"}><i/> {recordStage === "intro" ? "Preparing…" : recordStage === "outro" ? "Finishing…" : "Finish recording"}</button>}
          <p><Mic size={14}/> Up to 60 seconds · Please speak clearly</p>
        </div>
        {cameraError && <p className="error">{cameraError}</p>}
      </section>}

      {screen === "preview" && <section className="flow preview">
        <span className="eyebrow">{event.type === "reunion" ? "WELL, THAT HAPPENED" : "LOOKING GOOD?"}</span><h1>{event.type === "reunion" ? <>Still got it?<br/><em>Watch it back!</em></> : <>Your message,<br/><em>captured.</em></>}</h1><p className="lead">Review your greeting before sending it.</p>
        <div className="preview-video"><video src={videoUrl} controls playsInline/></div>
        <div className="preview-actions"><button className="secondary" onClick={retake}><RotateCcw size={17}/> Record again</button><button className="secondary" onClick={downloadPreview}><Download size={17}/> Download copy</button><button className="primary" onClick={submitGreeting} disabled={saving}>{saving ? "Saving recording…" : "Save my message"} <ArrowRight size={17}/></button></div>
        <p className="save-destination">{saveDirectoryName ? `Saving to: ${saveDirectoryName}` : "You will be asked to choose the event folder when saving."}</p>
        {saveError && <p className="error">{saveError}</p>}
        <p className="reassurance"><ShieldCheck size={15}/> Your branded video is saved to the event folder when you confirm.</p>
      </section>}

      {screen === "thanks" && <section className="thanks">
        <div className="thanks-icon"><Heart size={31}/></div><span className="eyebrow">A MEMORY TO KEEP</span><h1>Thank you for<br/><em>being part of their story.</em></h1>
        <p>Your message has been added to this celebration's mementos.</p><div className="thanks-note">{event.type === "reunion" ? <>Some things may have changed,<br/>but clearly we still know how to have fun!</> : <>Your message is now part of their story.<br/>Thank you for making this moment memorable.</>}</div>
        <button className="primary large" onClick={resetBooth}>Next guest <ArrowRight size={18}/></button>
      </section>}
    </main>

    <footer><span>VIDEO MEMENTO <i>BY TADHANA</i></span><span>CAPTURE · PRESERVE · RELIVE</span></footer>

    {adminOpen && <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setAdminOpen(false); }}>
      <section className="admin-panel" role="dialog" aria-modal="true" aria-labelledby="adminTitle">
        <div className="admin-head"><div><span className="eyebrow">BOOTH CONTROL</span><h2 id="adminTitle">Event settings</h2></div><button className="icon-btn" onClick={() => setAdminOpen(false)}><X size={19}/></button></div>
        <form className="admin-form" onSubmit={applyEvent}>
          <label>Event type<select value={eventType} onChange={(e) => setEventType(e.target.value)}>{Object.entries(EVENT_TEMPLATES).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
          <label>Event title<input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)}/></label>
          <label>Celebrant / hosts<input value={eventHosts} onChange={(e) => setEventHosts(e.target.value)}/></label>
          <label>Event description<input value={eventSubtitle} onChange={(e) => setEventSubtitle(e.target.value)}/></label>
          <div className="template-info"><b>{EVENT_TEMPLATES[eventType].label} question template</b><span>{EVENT_TEMPLATES[eventType].questions.length} guided prompts · 60-second recording limit</span></div>
          <button className="primary" type="submit">Save event settings <Check size={16}/></button>
        </form>
        <div className="storage-control">
          <div><span className="eyebrow">LOCAL EVENT STORAGE</span><b>{saveDirectoryName || "No event folder selected"}</b><small>Choose the USB drive or event folder where guest videos will be saved.</small></div>
          <button className="secondary small" type="button" onClick={chooseSaveFolder}><Download size={14}/> Choose folder</button>
        </div>
        {saveError && <p className="error">{saveError}</p>}
        <div className="gallery-head"><div><span className="eyebrow">THIS DEVICE</span><h3>Saved messages <b>{submissions.length}</b></h3></div><button className="secondary small" onClick={exportList} disabled={!submissions.length}><Download size={14}/> Export index</button></div>
        <p className="prototype-note">Videos are branded and saved locally. Keep the selected USB drive connected throughout the event. The guest index is stored in this browser; export it before closing the booth.</p>
        {submissions.length === 0 ? <div className="empty"><Image size={25}/><span>No messages have been submitted yet.</span></div> : <div className="submissions">{submissions.map((item) => <div className="submission" key={item.id}><div className="avatar">{item.guestName.slice(0,1).toUpperCase()}</div><div><b>{item.guestName}</b><small>{item.filename || "Video file"} · {item.prompt} · {new Date(item.createdAt).toLocaleString()}</small></div><span>{item.duration}s</span></div>)}</div>}
        {submissions.length > 0 && <button className="clear-btn" onClick={() => { if (window.confirm("Clear the local submission log?")) { setSubmissions([]); localStorage.removeItem(STORAGE_KEY); } }}>Clear local submission log</button>}
      </section>
    </div>}
  </div>;
}