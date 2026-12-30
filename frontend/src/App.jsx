import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Delete,
  DoorOpen,
  IndianRupee,
  Leaf,
  PackageCheck,
  Phone,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import WelcomeHeroVisual from "./components/WelcomeHeroVisual";
import brilliantBunchLogo from "./assets/brilliant-bunch-logo.jpg";
import {
  MACHINE_STATES,
  cancelOrTimeoutDetection,
  completeSecondGateAcceptance,
  completeSessionSubmission,
  createInitialMachineState,
  enterWaitingForInsertion,
  finishMachineReset,
  generateSessionId,
  handleBottleDetected,
  isValidMobileNumber,
  maskMobileNumber,
  simulateBottleInserted,
  startDetection,
  startVendingSession,
  triggerMachineReset,
} from "./machineController";
import "./App.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
const REWARD_PER_BOTTLE_INR = Number(
  import.meta.env.VITE_REWARD_PER_BOTTLE_INR || 5
);
const MAX_SCAN_SECONDS = 10;
const FRAME_INTERVAL_MS = 350;
const KEYPAD_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const ENVIRONMENT_QUOTES = [
  "Every plastic bottle recycled is a step toward a cleaner planet.",
  "The Earth is what we all have in common. — Wendell Berry",
  "Small acts, when multiplied by millions, can transform the world.",
  "Reuse the past, recycle the present, save the future.",
  "Protect our oceans and wildlife — give every bottle a second life.",
];

function BottleInsertionIllustration() {
  return (
    <svg
      width="220"
      height="120"
      viewBox="0 0 220 120"
      fill="none"
      aria-label="Insert plastic bottle illustration"
    >
      <rect
        x="20"
        y="70"
        width="180"
        height="36"
        rx="10"
        fill="#DCFCE7"
        stroke="#16A34A"
        strokeWidth="2"
      />
      <rect x="65" y="76" width="90" height="10" rx="5" fill="#14532D" />
      <g className="bottle-drop-anim">
        <rect
          x="96"
          y="16"
          width="28"
          height="50"
          rx="8"
          fill="#E0F2FE"
          stroke="#0284C7"
          strokeWidth="2"
        />
        <rect x="103" y="8" width="14" height="9" rx="3" fill="#0284C7" />
        <path
          d="M110 54L110 66M110 66L104 60M110 66L116 60"
          stroke="#16A34A"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

function App() {
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [mobileInput, setMobileInput] = useState("");
  const [mobileError, setMobileError] = useState("");

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [scanError, setScanError] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [countdown, setCountdown] = useState(MAX_SCAN_SECONDS);
  const [scanResult, setScanResult] = useState(null);
  const [frameSize, setFrameSize] = useState({ width: 640, height: 480 });

  const [hardwareStatusMessage, setHardwareStatusMessage] = useState("");
  const [isSavingSession, setIsSavingSession] = useState(false);
  const [sessionError, setSessionError] = useState("");

  const [machine, setMachine] = useState(() =>
    createInitialMachineState(REWARD_PER_BOTTLE_INR)
  );

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const scanningRef = useRef(false);
  const abortControllerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const timeoutRef = useRef(null);
  const machineTimerRef = useRef(null);
  const autoScanTriggeredRef = useRef(false);

  const clearMachineTimer = useCallback(() => {
    if (machineTimerRef.current) {
      clearTimeout(machineTimerRef.current);
      machineTimerRef.current = null;
    }
  }, []);

  const stopScan = useCallback(() => {
    scanningRef.current = false;
    setIsScanning(false);

    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const stopCameraTracks = useCallback(() => {
    stopScan();
    setScanResult(null);
    setMachine((prev) => cancelOrTimeoutDetection(prev));
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, [stopScan]);

  const startWebcam = useCallback(async () => {
    setCameraError("");
    setScanError("");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (err) {
      if (
        err.name === "NotAllowedError" ||
        err.name === "PermissionDeniedError"
      ) {
        setCameraError(
          "Camera permission was denied. Please allow camera access in your browser settings."
        );
      } else if (err.name === "NotFoundError") {
        setCameraError("No camera device was found on this computer.");
      } else {
        setCameraError(`Unable to start camera: ${err.message}`);
      }
    }
  }, []);

  // Re-attach stream if returning to Screen 2 from Screen 5
  useEffect(() => {
    if (
      cameraActive &&
      streamRef.current &&
      videoRef.current &&
      videoRef.current.srcObject !== streamRef.current
    ) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive, machine.machineState]);

  useEffect(() => {
    const quoteTimer = setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % ENVIRONMENT_QUOTES.length);
    }, 8000);
    return () => {
      clearInterval(quoteTimer);
      clearMachineTimer();
      stopCameraTracks();
    };
  }, [clearMachineTimer, stopCameraTracks]);

  function handleKeypadDigit(digit) {
    setMobileError("");
    setMobileInput((prev) => (prev.length < 10 ? prev + digit : prev));
  }

  function handleKeypadBackspace() {
    setMobileError("");
    setMobileInput((prev) => prev.slice(0, -1));
  }

  function handleKeypadClear() {
    setMobileError("");
    setMobileInput("");
  }

  async function handleStartSessionSubmit(event) {
    event.preventDefault();
    setMobileError("");
    setSessionError("");

    const cleaned = mobileInput.trim();
    if (!isValidMobileNumber(cleaned)) {
      setMobileError(
        "Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9."
      );
      return;
    }

    const sessionId = generateSessionId();
    const createdAt = new Date().toISOString();
    let registeredUserId = null;

    try {
      const response = await fetch(`${API_BASE_URL}/api/sessions/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          mobile_number: cleaned,
          created_at: createdAt,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        registeredUserId = data.user_id || null;
      }
    } catch {
      // Allow offline kiosk operation if backend is temporarily unreachable
    }

    setMachine((prev) =>
      startVendingSession(prev, cleaned, sessionId, createdAt, registeredUserId)
    );
    await startWebcam();
  }

  async function captureFrameBlob() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) {
      return null;
    }

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    setFrameSize({ width, height });

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, width, height);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.85);
    });
  }

  const handleStartScan = useCallback(async () => {
    const canScanFromState =
      machine.machineState === MACHINE_STATES.READY_TO_SCAN ||
      machine.machineState === MACHINE_STATES.REWARD_CALCULATION;

    if (!cameraActive || scanningRef.current || !canScanFromState) {
      return;
    }

    setScanError("");
    setSessionError("");
    setScanResult(null);
    setMachine((prev) => startDetection(prev));
    scanningRef.current = true;
    setIsScanning(true);
    setCountdown(MAX_SCAN_SECONDS);

    let remaining = MAX_SCAN_SECONDS;
    countdownIntervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining >= 1) {
        setCountdown(remaining);
      } else if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
    }, 1000);

    timeoutRef.current = setTimeout(() => {
      if (scanningRef.current) {
        stopScan();
        setMachine((prev) => cancelOrTimeoutDetection(prev));
        setScanResult({
          detected: false,
          count: 0,
          confidence: null,
          detections: [],
          message: "No bottle detected within 10 seconds.",
        });
      }
    }, MAX_SCAN_SECONDS * 1000);

    while (scanningRef.current) {
      const blob = await captureFrameBlob();
      if (!scanningRef.current || !blob) {
        break;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const formData = new FormData();
        formData.append("file", blob, "frame.jpg");

        const response = await fetch(`${API_BASE_URL}/api/detect`, {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data.detail || `Server error (HTTP ${response.status})`
          );
        }

        if (!scanningRef.current) {
          break;
        }

        if (data.detected) {
          const topConfidence =
            data.detections?.length > 0
              ? Math.max(...data.detections.map((d) => d.confidence))
              : null;

          stopScan();
          setScanResult({
            detected: true,
            count: data.count,
            confidence: topConfidence,
            detections: data.detections || [],
            message: data.message,
          });

          setMachine((prev) => handleBottleDetected(prev));
          fetch(`${API_BASE_URL}/api/hardware/cycle/arm`, {
            method: "POST",
          }).catch(() => {
            // Non-blocking; status polling handles offline hardware messaging
          });
          clearMachineTimer();
          machineTimerRef.current = setTimeout(() => {
            setMachine((prev) => enterWaitingForInsertion(prev));
          }, 700);
          break;
        }
      } catch (err) {
        if (err.name === "AbortError") {
          break;
        }
        stopScan();
        setMachine((prev) => cancelOrTimeoutDetection(prev));
        if (err instanceof TypeError) {
          setScanError(
            "Cannot reach the FastAPI backend. Make sure it is running on port 8000."
          );
        } else {
          setScanError(err.message || "Detection failed during scan.");
        }
        break;
      }

      if (scanningRef.current) {
        await new Promise((resolve) => setTimeout(resolve, FRAME_INTERVAL_MS));
      }
    }
  }, [cameraActive, clearMachineTimer, machine.machineState, stopScan]);

  // Automatically start scanning as soon as camera is active on Screen 2
  useEffect(() => {
    if (
      cameraActive &&
      machine.machineState === MACHINE_STATES.READY_TO_SCAN &&
      !isScanning &&
      !machine.lastError &&
      !autoScanTriggeredRef.current
    ) {
      autoScanTriggeredRef.current = true;
      handleStartScan();
    }
  }, [
    cameraActive,
    handleStartScan,
    isScanning,
    machine.lastError,
    machine.machineState,
  ]);

  const confirmRealBottleInserted = useCallback(() => {
    setSessionError("");
    setMachine((prev) => {
      const next = simulateBottleInserted(prev);
      if (next.machineState === MACHINE_STATES.PROCESSING) {
        clearMachineTimer();
        machineTimerRef.current = setTimeout(() => {
          setMachine((current) => {
            const accepted = completeSecondGateAcceptance(current);
            if (
              accepted.machineState === MACHINE_STATES.REWARD_CALCULATION &&
              accepted.sessionId
            ) {
              fetch(`${API_BASE_URL}/api/sessions/deposit`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  session_id: accepted.sessionId,
                  bottle_index: accepted.acceptedBottles,
                  weight_grams: null,
                  collected_at: new Date().toISOString(),
                }),
              }).catch(() => {
                // Non-blocking sync; /api/sessions also persists summary
              });
            }
            return accepted;
          });
        }, 900);
      }
      return next;
    });
  }, [clearMachineTimer]);

  // Poll the real NodeMCU v3 IR sensor while waiting for bottle insertion
  useEffect(() => {
    if (machine.machineState !== MACHINE_STATES.WAITING_FOR_INSERTION) {
      return undefined;
    }

    let cancelled = false;
    let timerId = null;
    let consecutiveFailures = 0;
    let sawGateOpen = false;

    async function pollHardwareSensor() {
      if (cancelled) return;
      try {
        const res = await fetch(`${API_BASE_URL}/api/hardware/status`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const status = await res.json();
        if (cancelled) return;

        if (!status.configured) {
          setHardwareStatusMessage(
            "NodeMCU IP not configured (set NODEMCU_BASE_URL in backend/.env)."
          );
        } else if (!status.connected) {
          consecutiveFailures += 1;
          if (consecutiveFailures >= 3) {
            setHardwareStatusMessage(
              "Hardware controller offline — waiting for NodeMCU connection..."
            );
          }
        } else {
          consecutiveFailures = 0;
          if (status.gate_open) {
            sawGateOpen = true;
          }
          setHardwareStatusMessage("IR sensor active — please insert bottle.");
        }

        if (
          status.ir_object_detected ||
          status.bottle_accepted ||
          (sawGateOpen && status.connected && !status.gate_open)
        ) {
          cancelled = true;
          confirmRealBottleInserted();
          return;
        }
      } catch {
        consecutiveFailures += 1;
        if (!cancelled && consecutiveFailures >= 3) {
          setHardwareStatusMessage("Checking hardware sensor...");
        }
      }

      if (!cancelled) {
        timerId = setTimeout(pollHardwareSensor, 600);
      }
    }

    pollHardwareSensor();

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [confirmRealBottleInserted, machine.machineState]);

  async function handleFinishSession() {
    if (
      machine.acceptedBottles <= 0 ||
      machine.sessionSubmitted ||
      isSavingSession
    ) {
      return;
    }

    setIsSavingSession(true);
    setSessionError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: machine.sessionId,
          mobile_number: machine.mobileNumber,
          accepted_bottle_count: machine.acceptedBottles,
          created_at: machine.sessionCreatedAt,
          completed_at: new Date().toISOString(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.detail || `Failed to save session (HTTP ${response.status})`
        );
      }

      stopCameraTracks();
      setMachine((prev) => completeSessionSubmission(prev, data));
    } catch (err) {
      if (err instanceof TypeError) {
        setSessionError(
          "Backend is unavailable. Unable to save your recycling session."
        );
      } else {
        setSessionError(err.message || "Unable to save recycling session.");
      }
    } finally {
      setIsSavingSession(false);
    }
  }

  const handleResetOrNewSession = useCallback(() => {
    autoScanTriggeredRef.current = false;
    stopCameraTracks();
    clearMachineTimer();
    setMobileInput("");
    setMobileError("");
    setSessionError("");
    setScanError("");
    setCameraError("");
    setScanResult(null);
    setHardwareStatusMessage("");
    setMachine((prev) => triggerMachineReset(prev));
    machineTimerRef.current = setTimeout(() => {
      setMachine((prev) => finishMachineReset(prev));
    }, 250);
  }, [clearMachineTimer, stopCameraTracks]);

  // Automatically return to the welcome screen 5 seconds after no object is detected
  useEffect(() => {
    if (
      !isScanning &&
      scanResult &&
      !scanResult.detected &&
      machine.machineState === MACHINE_STATES.READY_TO_SCAN
    ) {
      const returnTimer = setTimeout(() => {
        handleResetOrNewSession();
      }, 5000);
      return () => clearTimeout(returnTimer);
    }
    return undefined;
  }, [handleResetOrNewSession, isScanning, machine.machineState, scanResult]);

  // Automatically return to the welcome screen 5 seconds after reward request is submitted
  useEffect(() => {
    if (
      machine.machineState === MACHINE_STATES.PAYMENT_SUCCESS &&
      machine.savedConfirmation
    ) {
      const returnTimer = setTimeout(() => {
        handleResetOrNewSession();
      }, 5000);
      return () => clearTimeout(returnTimer);
    }
    return undefined;
  }, [handleResetOrNewSession, machine.machineState, machine.savedConfirmation]);

  const state = machine.machineState;
  const isWelcomeScreen = state === MACHINE_STATES.IDLE;
  const isDetectionScreen =
    state === MACHINE_STATES.READY_TO_SCAN ||
    state === MACHINE_STATES.DETECTING;
  const isFirstGateScreen =
    state === MACHINE_STATES.DOOR_OPEN ||
    state === MACHINE_STATES.WAITING_FOR_INSERTION;
  const isSecondGateScreen = state === MACHINE_STATES.PROCESSING;
  const isRewardSummaryScreen = state === MACHINE_STATES.REWARD_CALCULATION;
  const isConfirmationScreen = state === MACHINE_STATES.PAYMENT_SUCCESS;

  return (
    <div
      className={
        isWelcomeScreen ? "kiosk-shell kiosk-shell--welcome" : "kiosk-shell"
      }
    >
      {isWelcomeScreen && (
        <div className="welcome-ambient-bg" aria-hidden="true" />
      )}
      <div className={isWelcomeScreen ? "kiosk-inner--welcome" : "kiosk-inner"}>
      <header
        className={
          isWelcomeScreen ? "kiosk-topbar kiosk-topbar--welcome" : "kiosk-topbar"
        }
      >
        <div className="brand-lockup">
          <div className="brand-mark">
            <img
              src={brilliantBunchLogo}
              alt="Brilliant Bunch logo"
              className="brand-logo-img"
            />
          </div>
          <div>
            <div className="brand-name">Brilliant Bunch</div>
            <div className="brand-tagline">Smart Bottle Recycling</div>
          </div>
        </div>

        <div className="topbar-meta">
          {isWelcomeScreen ? (
            <span className="status-chip status-chip--welcome">
              <span className="status-pulse-dot" aria-hidden="true" />
              <span>System Online • Ready</span>
            </span>
          ) : (
            <span className="status-chip online">
              <Leaf size={15} />
              <span>One Bottle Closer to a Greener Earth</span>
            </span>
          )}
        </div>
      </header>

      {!isWelcomeScreen && !isConfirmationScreen && machine.sessionId && (
        <div className="session-info-bar" aria-label="Active session summary">
          <span className="session-info-item">
            <Phone size={15} />
            <span>User:</span>
            <strong>{maskMobileNumber(machine.mobileNumber)}</strong>
          </span>
          <span className="session-info-divider" />
          <span className="session-info-item">
            <PackageCheck size={15} />
            <span>Bottles collected:</span>
            <strong>{machine.acceptedBottles}</strong>
          </span>
          <span className="session-info-divider" />
          <span className="session-info-item">
            <IndianRupee size={15} />
            <span>Current reward:</span>
            <strong>₹{machine.currentRewardInr}</strong>
          </span>
        </div>
      )}

      <main className="kiosk-stage">
        {/* SCREEN 1: WELCOME / MOBILE NUMBER */}
        {isWelcomeScreen && (
          <section className="welcome-layout welcome-layout--cinematic">
            <div className="welcome-hero welcome-hero--cinematic">
              <div className="welcome-hero-copy">
                <h1 className="welcome-title welcome-title--cinematic hero-stagger-1">
                  Give Plastic a Second Life.
                </h1>
                <p className="welcome-subtitle welcome-subtitle--cinematic hero-stagger-2">
                  A smarter way to recycle. A greener way to live.
                </p>
                <div className="welcome-reward-badge hero-stagger-3">
                  <span className="reward-badge-pulse" aria-hidden="true" />
                  <span>
                    <strong>₹{REWARD_PER_BOTTLE_INR}</strong> per accepted bottle
                  </span>
                </div>
              </div>

              <div className="hero-stagger-4">
                <WelcomeHeroVisual />
              </div>
            </div>

            <form
              onSubmit={handleStartSessionSubmit}
              className="keypad-card keypad-card--cinematic"
            >
              <div className="keypad-header--cinematic">
                <h2 className="keypad-title">Enter 10-Digit Mobile Number</h2>
                <p className="keypad-subtitle">
                  Sign in with your mobile number to begin recycling
                </p>
              </div>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobileInput}
                onChange={(e) => {
                  setMobileInput(e.target.value.replace(/\D/g, ""));
                  setMobileError("");
                }}
                placeholder="0000000000"
                className="mobile-display"
                aria-label="10-digit mobile number"
              />

              <div className="keypad-grid" role="group" aria-label="Numeric keypad">
                {KEYPAD_DIGITS.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    className="key-btn"
                    onClick={() => handleKeypadDigit(digit)}
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  className="key-btn key-btn-muted"
                  onClick={handleKeypadClear}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="key-btn"
                  onClick={() => handleKeypadDigit("0")}
                >
                  0
                </button>
                <button
                  type="button"
                  className="key-btn key-btn-muted"
                  onClick={handleKeypadBackspace}
                  aria-label="Backspace"
                >
                  <Delete size={20} />
                </button>
              </div>

              <button
                type="submit"
                className="btn-kiosk btn-kiosk-primary btn-full"
              >
                <span>Continue</span>
                <ArrowRight size={20} />
              </button>

              {mobileError && (
                <div className="alert alert-error">{mobileError}</div>
              )}

              <p className="privacy-note">
                <ShieldCheck
                  size={14}
                  style={{ verticalAlign: "text-bottom", marginRight: 4 }}
                />
                Your mobile number is masked on screen and used only to record
                your recycling reward request.
              </p>
            </form>
          </section>
        )}

        {/* SCREEN 2: BOTTLE DETECTION */}
        {isDetectionScreen && (
          <section className="camera-focus-screen">
            <div className="camera-instructions">
              <h1 className="screen-title">
                Show your plastic bottle to the camera
              </h1>
              <p className="screen-instruction">
                Hold one bottle clearly inside the frame — scanning starts
                automatically.
              </p>
            </div>

            <div className="camera-focus-frame">
              <div
                className={`video-container video-container-16x9 ${
                  isScanning ? "scanning-active" : ""
                }`}
              >
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={cameraActive ? "video-feed" : "video-hidden"}
                />
                {isScanning && <div className="scan-laser" />}
                {isScanning && (
                  <div className="countdown-badge">
                    <span className="rec-dot" />
                    <span>Scanning: {countdown}s</span>
                  </div>
                )}
                {cameraActive &&
                  scanResult?.detected &&
                  scanResult.detections?.length > 0 && (
                    <svg
                      className="bbox-overlay"
                      viewBox={`0 0 ${frameSize.width} ${frameSize.height}`}
                      preserveAspectRatio="xMidYMid meet"
                    >
                      {scanResult.detections.map((det, idx) => {
                        const { x1, y1, x2, y2 } = det.bbox;
                        const boxWidth = Math.max(0, x2 - x1);
                        const boxHeight = Math.max(0, y2 - y1);
                        const label = `${det.class_name} ${(
                          det.confidence * 100
                        ).toFixed(1)}%`;
                        const labelY = y1 > 28 ? y1 - 26 : y1 + 4;
                        return (
                          <g key={`${idx}-${x1}-${y1}`}>
                            <rect
                              x={x1}
                              y={y1}
                              width={boxWidth}
                              height={boxHeight}
                              className="bbox-rect"
                            />
                            <rect
                              x={x1}
                              y={labelY}
                              width={Math.max(120, label.length * 9)}
                              height={24}
                              rx={5}
                              className="bbox-label-bg"
                            />
                            <text
                              x={x1 + 7}
                              y={labelY + 16}
                              className="bbox-label-text"
                            >
                              {label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                {!cameraActive && (
                  <div className="video-placeholder">
                    <Camera size={44} />
                    <p>Initializing camera...</p>
                  </div>
                )}
                <canvas ref={canvasRef} className="canvas-hidden" />
              </div>

              <div className="camera-feedback-row">
                {machine.lastError ? (
                  <div className="feedback-retry-group">
                    <div className="gate-warning-banner" role="alert">
                      <AlertTriangle size={18} className="shrink-0" />
                      <div className="gate-warning-text">
                        <strong>Please insert a valid plastic water bottle.</strong>
                        <span>
                          Your bottle was not accepted. Please try again with an
                          empty plastic water bottle.
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-retry-compact"
                      onClick={handleResetOrNewSession}
                    >
                      <ScanSearch size={15} />
                      <span>Retry Scan</span>
                    </button>
                  </div>
                ) : scanResult?.detected ? (
                  <span className="feedback-pill feedback-success">
                    Bottle detected (
                    {((scanResult.confidence || 0) * 100).toFixed(1)}%
                    confidence)
                  </span>
                ) : isScanning ? (
                  <span className="feedback-pill feedback-verifying">
                    Verifying bottle...
                  </span>
                ) : scanResult && !scanResult.detected ? (
                  <div className="feedback-retry-group">
                    <span className="feedback-pill feedback-warning">
                      Invalid object — Try again
                    </span>
                    <button
                      type="button"
                      className="btn-retry-compact"
                      onClick={handleResetOrNewSession}
                    >
                      <ScanSearch size={15} />
                      <span>Retry Scan</span>
                    </button>
                  </div>
                ) : cameraActive ? (
                  <span className="feedback-pill feedback-ready">
                    Camera ready — Show your bottle
                  </span>
                ) : null}

                {cameraError && (
                  <div className="alert alert-error">{cameraError}</div>
                )}
                {scanError && (
                  <div className="alert alert-error">{scanError}</div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* SCREEN 3: FIRST GATE / INSERTION */}
        {isFirstGateScreen && (
          <section className="center-card gate-customer-card">
            <h1 className="screen-title">Bottle detected successfully.</h1>
            <p className="screen-instruction">
              Please insert your bottle into the open intake gate.
            </p>

            <div className="door-frame" style={{ width: "100%" }}>
              <div
                className={`door-panel door-left ${
                  machine.firstGateOpen ? "open" : ""
                }`}
              />
              <div className="door-chamber">
                {state === MACHINE_STATES.WAITING_FOR_INSERTION
                  ? "Please insert your bottle"
                  : "Opening First Gate..."}
              </div>
              <div
                className={`door-panel door-right ${
                  machine.firstGateOpen ? "open" : ""
                }`}
              />
            </div>

            <div className="insertion-illustration" style={{ width: "100%" }}>
              <BottleInsertionIllustration />
            </div>

            <span className="feedback-pill feedback-ready">
              {state === MACHINE_STATES.WAITING_FOR_INSERTION
                ? hardwareStatusMessage || "Gate open — Waiting for bottle insertion"
                : "Preparing intake gate..."}
            </span>

            {machine.lastError && (
              <div className="alert alert-error" style={{ width: "100%" }}>
                {machine.lastError}
              </div>
            )}
          </section>
        )}

        {/* SCREEN 4: SECOND GATE / ACCEPTANCE */}
        {isSecondGateScreen && (
          <section className="center-card">
            <div className="success-badge-circle">
              <DoorOpen size={34} />
            </div>
            <h1 className="screen-title">Accepting Your Bottle...</h1>
            <p className="screen-instruction">
              Moving bottle safely into the collection compartment.
            </p>
            <div className="door-frame" style={{ width: "100%" }}>
              <div
                className={`door-panel door-left ${
                  machine.secondGateOpen ? "open" : ""
                }`}
              />
              <div className="door-chamber">Verifying Collection...</div>
              <div
                className={`door-panel door-right ${
                  machine.secondGateOpen ? "open" : ""
                }`}
              />
            </div>
          </section>
        )}

        {/* SCREEN 5: REWARD SUMMARY */}
        {isRewardSummaryScreen && (
          <section className="center-card">
            <div className="success-badge-circle">
              <CheckCircle2 size={38} />
            </div>
            <h1 className="screen-title">Bottle accepted successfully!</h1>
            <p className="screen-instruction">
              Finish your session to record your reward request.
            </p>

            <div className="summary-table">
              <div className="summary-row">
                <span>Mobile number</span>
                <strong>{maskMobileNumber(machine.mobileNumber)}</strong>
              </div>
              <div className="summary-row">
                <span>Accepted bottles</span>
                <strong>{machine.acceptedBottles}</strong>
              </div>
              <div className="summary-row">
                <span>Reward per bottle</span>
                <strong>₹{machine.rewardPerBottleInr}</strong>
              </div>
              <div className="summary-row highlight">
                <span>Total reward</span>
                <strong>₹{machine.currentRewardInr}</strong>
              </div>
            </div>

            {sessionError && (
              <div className="alert alert-error" style={{ width: "100%" }}>
                {sessionError}
              </div>
            )}

            <button
              type="button"
              className="btn-kiosk btn-kiosk-forest btn-full"
              onClick={handleFinishSession}
              disabled={isSavingSession}
            >
              <IndianRupee size={20} />
              <span>
                {isSavingSession ? "Recording..." : "Finish & Save Reward"}
              </span>
            </button>
          </section>
        )}

        {/* SCREEN 6: REWARD PROCESSING CONFIRMATION */}
        {isConfirmationScreen && machine.savedConfirmation && (
          <section className="center-card confirmation-processing-card">
            <div className="success-badge-circle">
              <Wallet size={38} />
            </div>
            <h1 className="screen-title">
              Reward Request Submitted Successfully!
            </h1>
            <p className="screen-instruction">
              Your recycling reward is now being processed.
            </p>

            <div className="summary-table summary-table-mint">
              <div className="summary-row">
                <span>Transaction ID</span>
                <strong>{machine.savedConfirmation.session_id}</strong>
              </div>
              <div className="summary-row">
                <span>Registered mobile number</span>
                <strong>
                  {machine.savedConfirmation.masked_mobile_number}
                </strong>
              </div>
              <div className="summary-row">
                <span>Total accepted bottles</span>
                <strong>
                  {machine.savedConfirmation.accepted_bottle_count}
                </strong>
              </div>
              <div className="summary-row">
                <span>Reward per bottle</span>
                <strong>
                  ₹{machine.savedConfirmation.reward_per_bottle_inr}
                </strong>
              </div>
              <div className="summary-row highlight">
                <span>Total reward amount</span>
                <strong>
                  ₹{machine.savedConfirmation.total_reward_amount}
                </strong>
              </div>
              <div className="summary-row">
                <span>Payment status</span>
                <span className="processing-status-badge">Processing</span>
              </div>
            </div>

            <div className="customer-processing-notice">
              <p>
                Our Brilliant Bunch team is processing your reward request. After
                verification, your reward will be credited to your registered
                payment account.
              </p>
              <span className="supporting-thanks">
                Thank you for making a difference through recycling!
              </span>
            </div>

            <button
              type="button"
              className="btn-kiosk btn-kiosk-primary btn-full"
              onClick={handleResetOrNewSession}
            >
              <RotateCcw size={20} />
              <span>Start New Session</span>
            </button>
          </section>
        )}
      </main>

      <footer
        className={
          isWelcomeScreen ? "kiosk-footer kiosk-footer--welcome" : "kiosk-footer"
        }
      >
        &ldquo;{ENVIRONMENT_QUOTES[quoteIndex]}&rdquo;
      </footer>
      </div>
    </div>
  );
}

export default App;
