import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Camera, Check, FlipHorizontal, Heart, Mic,
  RotateCcw, ShieldCheck, Sparkles, UploadCloud, Video
} from "lucide-react";
import {
  getActivePrompts, getLiveEvent, insertMementoSubmission, isSupabaseConfigured,
  makeUuid, uploadMementoVideo
} from "./lib/supabase";
import "./memento.css";

const DEFAULT_EVENT_SLUG = "johnnies-christmas-reunion";
const MAX_UPLOAD_BYTES = 250 * 1024 * 1024;

function formatTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text || "").split(/\s+/);
  let line = "";
  let lineNumber = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineNumber * lineHeight);
      line = word;
      lineNumber += 1;
      if (lineNumber >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lineNumber < maxLines) ctx.fillText(line, x, y + lineNumber * lineHeight);
}

export default function MementoApp() {
  const [screen, setScreen] = useState("loading");
  const [event, setEvent] = useState(null);
  const [prompts, setPrompts] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [guestName, setGuestName] = useState("");
  const [consent, setConsent] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState(null);
  const [freeSpeak, setFreeSpeak] = useState(false);
  const [facingMode, setFacingMode] = useState("user");
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordStage, setRecordStage] = useState("ready");
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const cameraRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const blobRef = useRef(null);
  const previewUrlRef = useRef("");
  const canvasRef = useRef(null);
  const canvasStreamRef = useRef(null);
  const animationRef = useRef(null);
  const timerRef = useRef(null);
  const stageTimeoutRef = useRef(null);
  const stageRef = useRef("ready");
  const elapsedRef = useRef(0);
  const finishWithOutroRef = useRef(null);
  const pendingSubmissionRef = useRef(null);

  const eventSlug = new URLSearchParams(window.location.search).get("event") || DEFAULT_EVENT_SLUG;
  const maxSeconds = Number(event?.max_duration_seconds || 60);

  useEffect(() => {
    let cancelled = false;

    async function loadEvent() {
      try {
        if (!isSupabaseConfigured) {
          throw new Error("The app needs its Supabase environment settings before it can load this event.");
        }
        const liveEvent = await getLiveEvent(eventSlug);
        if (!liveEvent) {
          throw new Error("This event link is unavailable or the organizers have closed submissions.");
        }
        const activePrompts = await getActivePrompts(liveEvent.id);
        if (!cancelled) {
          setEvent(liveEvent);
          setPrompts(activePrompts);
          setSecondsLeft(Number(liveEvent.max_duration_seconds || 60));
          setScreen("welcome");
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error.message || "We couldn't load this event. Please ask the event team for help.");
          setScreen("unavailable");
        }
      }
    }

    loadEvent();
    return () => { cancelled = true; };
  }, [eventSlug]);

  useEffect(() => {
    if (screen === "record" && cameraRef.current && streamRef.current) {
      cameraRef.current.srcObject = streamRef.current;
      cameraRef.current.play().catch(() => {});
    }
  }, [screen, cameraReady]);

  function stopTimer() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }

  function stopCamera() {
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraReady(false);
  }

  function clearPreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = "";
    setPreviewUrl("");
    blobRef.current = null;
  }

  function stopAnimation() {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    animationRef.current = null;
    if (canvasStreamRef.current) canvasStreamRef.current.getTracks().forEach((track) => track.stop());
    canvasStreamRef.current = null;
  }

  useEffect(() => () => {
    stopTimer();
    if (stageTimeoutRef.current) window.clearTimeout(stageTimeoutRef.current);
    stopAnimation();
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  async function openCamera(mode = facingMode) {
    setCameraError("");
    stopCamera();
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access needs HTTPS. Please open this event link in Safari or Chrome.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 720 },
          height: { ideal: 1280 },
        },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      if (cameraRef.current) {
        cameraRef.current.srcObject = stream;
        cameraRef.current.play().catch(() => {});
      }
      setCameraReady(true);
      setScreen("record");
    } catch (error) {
      setCameraError(
        error.name === "NotAllowedError"
          ? "Camera or microphone access was blocked. Allow both permissions in your browser settings, then try again."
          : (error.message || "We couldn't open your camera. Please try again.")
      );
    }
  }

  function drawTitleCard(ctx, closing = false) {
    const width = 720;
    const height = 1280;
    ctx.fillStyle = closing ? "#f8c27f" : "#efa56d";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#ffd09a";
    ctx.lineWidth = 8;
    for (let x = 0; x <= width; x += 90) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y <= height; y += 110) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    ctx.fillStyle = "#d95759";
    ctx.fillRect(42, 250, 636, 760);
    ctx.fillStyle = "#fff0d3";
    ctx.fillRect(55, 263, 610, 734);
    ctx.strokeStyle = "#861b4b";
    ctx.lineWidth = 5;
    ctx.strokeRect(55, 263, 610, 734);
    ctx.textAlign = "center";
    ctx.fillStyle = "#861b4b";
    ctx.font = "800 22px Arial, sans-serif";
    ctx.fillText("FATHER SATURNINO URIOS UNIVERSITY", 360, 350);
    ctx.font = "900 76px Arial Black, Arial, sans-serif";
    ctx.fillText("JOHNNIE", 360, 485);
    ctx.fillText("@ 30!", 360, 575);
    ctx.font = "800 25px Arial, sans-serif";
    drawWrappedText(ctx, closing ? (guestName || "A FELLOW JOHNNIE") : "ONCE A JOHNNIE, ALWAYS A JOHNNIE!", 360, 660, 520, 38, 2);
    ctx.font = "600 20px Arial, sans-serif";
    ctx.fillText(closing ? "A LITTLE MISCHIEF · A LOT OF MEMORIES" : "CHRISTMAS REUNION · CLASS OF 1996", 360, 790);
    ctx.fillStyle = "#861b4b";
    ctx.fillRect(155, 860, 410, 58);
    ctx.fillStyle = "#fff0d3";
    ctx.font = "800 18px Arial, sans-serif";
    ctx.fillText(closing ? "URIANS FOREVER" : "VIDEO MEMENTO · BY TADHANA", 360, 897);
    ctx.font = "700 18px Arial, sans-serif";
    ctx.fillStyle = "#861b4b";
    ctx.fillText(closing ? "THANKS FOR KEEPING THE STORY ALIVE" : "LEAVE A JOHNNIE MEMORY", 360, 1080);
  }

  function drawLiveFrame(ctx, video) {
    const width = 720;
    const height = 1280;
    if (video?.readyState >= 2) {
      const sourceWidth = video.videoWidth || 720;
      const sourceHeight = video.videoHeight || 1280;
      const scale = Math.max(width / sourceWidth, height / sourceHeight);
      const cropWidth = width / scale;
      const cropHeight = height / scale;
      const sx = (sourceWidth - cropWidth) / 2;
      const sy = (sourceHeight - cropHeight) / 2;
      ctx.save();
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, cropWidth, cropHeight, 0, 0, width, height);
      ctx.restore();
    } else {
      ctx.fillStyle = "#25213a";
      ctx.fillRect(0, 0, width, height);
    }

    const gradient = ctx.createLinearGradient(0, 870, 0, height);
    gradient.addColorStop(0, "rgba(20,18,35,0)");
    gradient.addColorStop(1, "rgba(20,18,35,.86)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 850, width, 430);
    ctx.fillStyle = "#fff4df";
    ctx.textAlign = "left";
    ctx.font = "700 20px Arial, sans-serif";
    ctx.fillText("JOHNNIE @ 30 · CLASS OF '96", 42, 72);
    ctx.font = "900 44px Arial Black, Arial, sans-serif";
    ctx.fillText((guestName || "A FELLOW JOHNNIE").slice(0, 24).toUpperCase(), 42, 1160);
    ctx.font = "700 18px Arial, sans-serif";
    ctx.fillStyle = "#f8c27f";
    ctx.fillText("VIDEO MEMENTO · BY TADHANA", 42, 1200);
  }

  function finishWithOutro() {
    if (stageRef.current === "outro" || recorderRef.current?.state !== "recording") return;
    stopTimer();
    stageRef.current = "outro";
    setRecordStage("outro");
    if (stageTimeoutRef.current) window.clearTimeout(stageTimeoutRef.current);
    stageTimeoutRef.current = window.setTimeout(() => {
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    }, 1800);
  }
  finishWithOutroRef.current = finishWithOutro;

  useEffect(() => {
    if (!recording || recordStage !== "live") return undefined;
    timerRef.current = window.setInterval(() => {
      elapsedRef.current += 1;
      const remaining = Math.max(0, maxSeconds - elapsedRef.current);
      setSecondsLeft(remaining);
      if (remaining <= 0) finishWithOutroRef.current?.();
    }, 1000);
    return stopTimer;
  }, [recording, recordStage, maxSeconds]);

  async function startRecording() {
    if (!streamRef.current || !cameraRef.current) return;
    if (!window.MediaRecorder) {
      setCameraError("This browser does not support video recording. Please use a recent version of Safari or Chrome.");
      return;
    }

    chunksRef.current = [];
    elapsedRef.current = 0;
    setSecondsLeft(maxSeconds);
    setCameraError("");
    setSaveError("");

    try {
      await document.fonts?.ready;
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 1280;
      canvasRef.current = canvas;
      const ctx = canvas.getContext("2d");
      stageRef.current = "intro";

      const paint = () => {
        if (stageRef.current === "intro") drawTitleCard(ctx, false);
        else if (stageRef.current === "outro") drawTitleCard(ctx, true);
        else drawLiveFrame(ctx, cameraRef.current);
        animationRef.current = requestAnimationFrame(paint);
      };
      paint();

      const canvasStream = canvas.captureStream(30);
      canvasStreamRef.current = canvasStream;
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...streamRef.current.getAudioTracks(),
      ]);
      const mimeType = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
        "video/mp4",
      ].find((type) => MediaRecorder.isTypeSupported?.(type));

      const recorder = new MediaRecorder(combinedStream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setCameraError("The recording was interrupted. Please try again.");
      };
      recorder.onstop = () => {
        stopAnimation();
        if (stageTimeoutRef.current) window.clearTimeout(stageTimeoutRef.current);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
        stopCamera();
        setRecording(false);
        setRecordStage("ready");
        stopTimer();
        if (!blob.size) {
          setCameraError("No video was captured. Please try recording again.");
          setScreen("record");
          return;
        }
        blobRef.current = blob;
        const nextUrl = URL.createObjectURL(blob);
        previewUrlRef.current = nextUrl;
        setPreviewUrl(nextUrl);
        setScreen("preview");
      };

      recorder.start(250);
      setRecording(true);
      setRecordStage("intro");
      stageTimeoutRef.current = window.setTimeout(() => {
        stageRef.current = "live";
        setRecordStage("live");
      }, 2200);
    } catch (error) {
      stopAnimation();
      setCameraError(error.message || "We couldn't start the recording. Please try again.");
      setRecording(false);
      setRecordStage("ready");
    }
  }

  function stopRecording() {
    if (recordStage === "live") finishWithOutro();
  }

  async function retake() {
    clearPreview();
    setSecondsLeft(maxSeconds);
    setSaveError("");
    await openCamera(facingMode);
  }

  async function submitMemento() {
    if (!blobRef.current || saving || !event) return;
    if (blobRef.current.size > MAX_UPLOAD_BYTES) {
      setSaveError("This video is larger than the 250 MB event upload limit. Please record a shorter message.");
      return;
    }

    setSaving(true);
    setSaveError("");
    try {
      if (!pendingSubmissionRef.current) {
        const submissionId = makeUuid();
        const storagePath = await uploadMementoVideo(blobRef.current, event.id, submissionId);
        pendingSubmissionRef.current = {
          id: submissionId,
          event_id: event.id,
          guest_name: guestName.trim(),
          prompt_id: freeSpeak ? null : selectedPrompt?.id || null,
          storage_path: storagePath,
          mime_type: (blobRef.current.type || "video/webm").split(";")[0],
          file_size_bytes: blobRef.current.size,
          duration_seconds: Math.max(1, Math.min(maxSeconds, Math.round(elapsedRef.current))),
          consent: true,
        };
      }

      await insertMementoSubmission(pendingSubmissionRef.current);
      pendingSubmissionRef.current = null;
      setSubmitted(true);
      clearPreview();
      setScreen("thanks");
    } catch (error) {
      setSaveError(
        pendingSubmissionRef.current
          ? `Your video reached secure storage, but its submission record needs another try. Keep this screen open and tap retry. ${error.message || ""}`
          : (error.message || "We couldn't upload your video. Your preview is still here; please try again.")
      );
    } finally {
      setSaving(false);
    }
  }

  function resetForNextGuest() {
    stopTimer();
    stopCamera();
    stopAnimation();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    if (stageTimeoutRef.current) window.clearTimeout(stageTimeoutRef.current);
    clearPreview();
    setGuestName("");
    setConsent(false);
    setSelectedPrompt(null);
    setFreeSpeak(false);
    setCameraError("");
    setSaveError("");
    setSubmitted(false);
    pendingSubmissionRef.current = null;
    elapsedRef.current = 0;
    setSecondsLeft(maxSeconds);
    setScreen("welcome");
  }

  const selectedQuestion = freeSpeak ? "A message from the heart" : selectedPrompt?.prompt_text;
  const progressStep = ({ welcome: 1, guest: 2, prompt: 3, record: 4, preview: 5, thanks: 6 })[screen] || 1;

  if (screen === "loading") {
    return <div className="memento-shell loading-shell"><div className="loading-sticker">VM</div><p>Loading your event memento…</p></div>;
  }

  if (screen === "unavailable") {
    return (
      <div className="memento-shell">
        <header className="memento-header"><div className="mini-logo">VM</div><span>MY VIDEO MEMENTO <b>BY TADHANA</b></span></header>
        <main className="memento-main">
          <section className="memento-screen centered-screen">
            <div className="big-sticker">:(</div>
            <p className="eyebrow">EVENT LINK CHECK</p>
            <h1>Oops!<br /><em>Not this time.</em></h1>
            <p className="body-copy">{loadError}</p>
            <p className="tiny-note">Please ask the event team for the correct event QR code.</p>
          </section>
        </main>
        <footer className="memento-footer">CAPTURE · PRESERVE · RELIVE</footer>
      </div>
    );
  }

  return (
    <div className="memento-shell">
      <header className="memento-header">
        <div className="brand-lockup">
          <div className="mini-logo">VM</div>
          <div><strong>MY VIDEO MEMENTO</strong><span>BY TADHANA</span></div>
        </div>
        <span className="header-event">JOHNNIES <b>’96</b></span>
      </header>

      <main className="memento-main">
        <div className="progress-track" aria-label={`Step ${progressStep} of 6`}>
          {Array.from({ length: 6 }).map((_, index) => <span key={index} className={index < progressStep ? "progress-dot active" : "progress-dot"} />)}
          <span className="progress-label">{progressStep}/6</span>
        </div>

        {screen === "welcome" && (
          <section className="memento-screen welcome-screen">
            <div className="welcome-art">
              <span className="sticker sticker-top">CLASS OF ’96</span>
              <span className="sparkle-one">✳</span>
              <span className="sparkle-two">✦</span>
              <div className="cassette"><span>PLAY ▶</span><strong>JOHNNIE<br />MEMORIES</strong><i /><i /></div>
              <span className="sticker sticker-bottom">NO. 96 · STILL ICONIC</span>
            </div>
            <p className="eyebrow">FATHER SATURNINO URIOS UNIVERSITY</p>
            <h1>Once a Johnnie,<br />always a <em>Johnnie!</em></h1>
            <p className="body-copy">Thirty years, countless stories. Come on, Johnnie—leave us a memory!</p>
            <div className="event-chip"><Sparkles size={14} /> {event?.title} · CLASS OF 1996</div>
            <div className="bottom-actions">
              <button className="action-button" onClick={() => setScreen("guest")}>LET'S MAKE A MEMORY <ArrowRight size={18} /></button>
              <p className="privacy-line"><ShieldCheck size={14} /> Your video goes to the organizers for review first.</p>
            </div>
          </section>
        )}

        {screen === "guest" && (
          <section className="memento-screen guest-screen">
            <button className="text-back" onClick={() => setScreen("welcome")}><ArrowLeft size={16} /> BACK</button>
            <p className="eyebrow">ROLL CALL · ST. JOHN CLASS OF 1996</p>
            <h1>Who's this<br /><em>troublemaker?</em></h1>
            <p className="body-copy">Name check, Johnnie. No aliases. We still remember everything.</p>
            <label className="field-label" htmlFor="guest-name">YOUR NAME</label>
            <input id="guest-name" className="name-input" value={guestName} maxLength={80} autoComplete="name" placeholder="Type your name…" onChange={(e) => setGuestName(e.target.value)} />
            <label className="consent-row">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>I agree to be recorded. The organizers will review my video before sharing it.</span>
            </label>
            <div className="bottom-actions">
              <button className="action-button" disabled={!guestName.trim() || !consent} onClick={() => setScreen("prompt")}>NEXT UP <ArrowRight size={18} /></button>
              <p className="privacy-line"><ShieldCheck size={14} /> Your recording stays private until the client approves release.</p>
            </div>
          </section>
        )}

        {screen === "prompt" && (
          <section className="memento-screen prompt-screen">
            <button className="text-back" onClick={() => setScreen("guest")}><ArrowLeft size={16} /> BACK</button>
            <p className="eyebrow">THIRTY YEARS LATER</p>
            <h1>Spill the<br /><em>tea, Johnnie.</em></h1>
            <p className="body-copy compact-copy">Pick a question—or speak from the heart.</p>
            <div className="prompt-options">
              {prompts.map((prompt, index) => (
                <button key={prompt.id} className={selectedPrompt?.id === prompt.id && !freeSpeak ? "prompt-option selected" : "prompt-option"} onClick={() => { setSelectedPrompt(prompt); setFreeSpeak(false); }}>
                  <span>{String(index + 1).padStart(2, "0")}</span><b>{prompt.prompt_text}</b>{selectedPrompt?.id === prompt.id && !freeSpeak && <Check size={17} />}
                </button>
              ))}
              <button className={freeSpeak ? "prompt-option freestyle selected" : "prompt-option freestyle"} onClick={() => { setSelectedPrompt(null); setFreeSpeak(true); }}>
                <span>✳</span><b>I'll speak freestyle</b>{freeSpeak && <Check size={17} />}
              </button>
            </div>
            <div className="bottom-actions">
              <button className="action-button" disabled={!selectedPrompt && !freeSpeak} onClick={() => openCamera(facingMode)}>LET'S ROLL <Camera size={18} /></button>
              {cameraError && <p className="inline-error">{cameraError}</p>}
            </div>
          </section>
        )}

        {screen === "record" && (
          <section className="memento-screen record-screen">
            <div className="record-heading">
              <p className="eyebrow">LIGHTS · CAMERA · JOHNNIE</p>
              <h1>{recordStage === "outro" ? "That's a wrap!" : "Own the moment."}</h1>
              <p className="record-prompt">{selectedQuestion}</p>
            </div>
            <div className="camera-stage">
              <video ref={cameraRef} autoPlay muted playsInline />
              {!cameraReady && <div className="camera-placeholder"><Camera size={30} /><span>Opening your camera…</span></div>}
              <div className="camera-topline"><span className={recording && recordStage === "live" ? "rec-pill live" : "rec-pill"}><i />{recordStage === "intro" ? "GET READY" : recordStage === "outro" ? "WRAPPING UP" : recording ? "REC" : "CAMERA READY"}</span><span className="camera-time">{formatTime(secondsLeft)}</span></div>
              <button className="flip-camera" type="button" disabled={recording} aria-label="Switch camera" onClick={() => { const next = facingMode === "user" ? "environment" : "user"; setFacingMode(next); openCamera(next); }}><FlipHorizontal size={17} /></button>
            </div>
            <div className="record-actions">
              {!recording ? (
                <button className="record-button" disabled={!cameraReady} onClick={startRecording}><span /> START RECORDING</button>
              ) : (
                <button className="stop-button" disabled={recordStage !== "live"} onClick={stopRecording}><span /> {recordStage === "intro" ? "GET READY…" : recordStage === "outro" ? "SAVING…" : "FINISH RECORDING"}</button>
              )}
              <p><Mic size={14} /> UP TO {maxSeconds} SECONDS OF SPEAKING TIME</p>
            </div>
            {cameraError && <p className="inline-error">{cameraError}</p>}
          </section>
        )}

        {screen === "preview" && (
          <section className="memento-screen preview-screen">
            <p className="eyebrow">WELL, THAT HAPPENED</p>
            <h1>Still got it?<br /><em>Watch it back!</em></h1>
            <p className="body-copy compact-copy">Your video is ready. Happy with it?</p>
            <div className="preview-frame"><video src={previewUrl} controls playsInline /></div>
            <div className="bottom-actions preview-actions">
              <button className="secondary-button" onClick={retake} disabled={saving || Boolean(pendingSubmissionRef.current)}><RotateCcw size={17} /> RETAKE</button>
              <button className="action-button" onClick={submitMemento} disabled={saving}>
                {saving ? <><span className="button-spinner" /> UPLOADING…</> : <>SEND MY MEMENTO <UploadCloud size={18} /></>}
              </button>
              {saveError && <div className="upload-error" role="alert"><b>Not submitted yet.</b><span>{saveError}</span><button onClick={submitMemento} disabled={saving}>TRY AGAIN</button></div>}
              <p className="privacy-line"><ShieldCheck size={14} /> Your memento is private and will be reviewed before sharing.</p>
            </div>
          </section>
        )}

        {screen === "thanks" && (
          <section className="memento-screen thanks-screen">
            <div className="thanks-sticker"><Heart size={38} fill="currentColor" /></div>
            <p className="eyebrow">MISSION ACCOMPLISHED</p>
            <h1>You're a<br /><em>legend, Johnnie!</em></h1>
            <p className="body-copy">Your video memento has been safely submitted.</p>
            <div className="review-note"><ShieldCheck size={20} /><span>The organizers will review the collection before any videos are shared. Thanks for adding your story!</span></div>
            <div className="bottom-actions">
              <button className="action-button" onClick={resetForNextGuest}>NEXT GUEST <ArrowRight size={18} /></button>
              <p className="privacy-line"><Check size={14} /> Submission received. You're all set.</p>
            </div>
          </section>
        )}
      </main>

      <footer className="memento-footer"><span>MY VIDEO MEMENTO <b>BY TADHANA</b></span><span>CAPTURE · PRESERVE · RELIVE</span></footer>
    </div>
  );
}
