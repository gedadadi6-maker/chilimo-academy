import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  VideoOff,
  Clock
} from 'lucide-react';
import jsQR from 'jsqr';
import { GateScanLog, Language, SmartDigitalIdCard } from '../types';
import {
  getAllSyncedIdCards,
  getStoredGateScanLogs,
  recordLiveGateCheckIn
} from '../data/mockData';
import { pickLang } from '../translations';

interface GateCheckInStationPanelProps {
  currentLang: Language;
  onNotify?: (msg: string) => void;
}

function playGateChime(success: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'triangle';
    osc.frequency.value = success ? 880 : 320;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.14 : 0.28));
  } catch {
    // Ignore audio context restrictions
  }
}

export const GateCheckInStationPanel: React.FC<GateCheckInStationPanelProps> = ({
  currentLang,
  onNotify
}) => {
  const [cards, setCards] = useState<SmartDigitalIdCard[]>(() => getAllSyncedIdCards());
  const [logs, setLogs] = useState<GateScanLog[]>(() => getStoredGateScanLogs());
  const [gateLocation, setGateLocation] = useState<string>('Main Campus Gate A (Burayu)');
  const [scanType, setScanType] = useState<GateScanLog['scanType']>('gate_entry');
  const [manualQuery, setManualQuery] = useState<string>('');
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>('');
  const [lastOutcome, setLastOutcome] = useState<{
    card: SmartDigitalIdCard;
    log: GateScanLog;
    clearedPayment: boolean;
    isLate: boolean;
    statusMessage: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDecodedRef = useRef<{ value: string; time: number }>({ value: '', time: 0 });

  useEffect(() => {
    const sync = () => {
      setCards(getAllSyncedIdCards());
      setLogs(getStoredGateScanLogs());
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const processScanValue = (rawInput: string) => {
    const query = rawInput.trim();
    if (!query) return;

    let parsedId = query;
    try {
      const obj = JSON.parse(query);
      if (obj?.id) parsedId = String(obj.id);
    } catch {
      // Plain ID or barcode text
    }

    const qLower = parsedId.toLowerCase();
    const matched = cards.find(
      (c) =>
        c.holderId.toLowerCase() === qLower ||
        c.barcodeNumber.toLowerCase() === qLower ||
        c.fullName.toLowerCase().includes(qLower)
    );

    if (!matched) {
      playGateChime(false);
      onNotify?.(`Unrecognized ID / QR code: "${parsedId}"`);
      return;
    }

    const result = recordLiveGateCheckIn({
      card: matched,
      scanType,
      gateLocation
    });
    setLastOutcome({ card: matched, ...result });
    setLogs(getStoredGateScanLogs());
    playGateChime(result.log.status === 'granted');
    onNotify?.(result.statusMessage);
  };

  const startLiveCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera access requires HTTPS or a supported browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setCameraActive(true);

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data) {
              const now = Date.now();
              if (
                code.data !== lastDecodedRef.current.value ||
                now - lastDecodedRef.current.time > 3500
              ) {
                lastDecodedRef.current = { value: code.data, time: now };
                processScanValue(code.data);
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      }, 100);
    } catch {
      setCameraError('Camera permission was denied or no webcam was detected.');
      stopCamera();
    }
  };

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todayLogs = logs.filter((l) => l.timestamp.startsWith(todayPrefix));
  const grantedCount = logs.filter((l) => l.status === 'granted').length;
  const flaggedCount = logs.filter((l) => l.status !== 'granted').length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-amber-600" />
            <h3 className="font-serif text-lg font-bold text-[#0f1e36]">
              {pickLang(
                currentLang,
                'Karra Mana Barumsaa — Sakatta’aa QR Kaameraa (Live Gate Station)',
                'Live Webcam QR Gate Check-In & Attendance Station',
                'ቀጥታ የካሜራ QR የበር መቆጣጠሪያ እና ክትትል'
              )}
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Scan student or teacher QR ID cards via live webcam or barcode scanner to log arrivals, detect lateness, check tuition clearance, and notify parents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={gateLocation}
            onChange={(e) => setGateLocation(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
          >
            <option>Main Campus Gate A (Burayu)</option>
            <option>KG Wing Gate B</option>
            <option>School Bus Boarding Bay</option>
            <option>Main Library Checkpoint</option>
          </select>

          <select
            value={scanType}
            onChange={(e) => setScanType(e.target.value as any)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
          >
            <option value="gate_entry">Gate Entry (Check-In)</option>
            <option value="gate_exit">Gate Exit (Check-Out)</option>
            <option value="bus_boarding">Bus Boarding</option>
            <option value="library_access">Library Checkpoint</option>
          </select>
        </div>
      </div>

      {/* Live Gate KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase text-slate-500 block">Total Gate Scans</span>
          <strong className="text-2xl font-mono tabular-nums text-[#0f1e36]">{logs.length}</strong>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase text-slate-500 block">Today&apos;s Scans</span>
          <strong className="text-2xl font-mono tabular-nums text-blue-700">{todayLogs.length}</strong>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase text-slate-500 block">Verified &amp; Granted</span>
          <strong className="text-2xl font-mono tabular-nums text-emerald-700">{grantedCount}</strong>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold uppercase text-slate-500 block">Late / Fee Alerts</span>
          <strong className="text-2xl font-mono tabular-nums text-amber-700">{flaggedCount}</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Camera + Manual Scan Input */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-[#0f1e36]">Webcam QR Scanner</h4>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <VideoOff className="w-3.5 h-3.5" />
                <span>Stop Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startLiveCamera}
                className="px-3.5 py-1.5 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>Start Live Camera</span>
              </button>
            )}
          </div>

          <div className="aspect-video rounded-xl bg-slate-950 overflow-hidden relative flex items-center justify-center border border-slate-800">
            {cameraActive ? (
              <>
                <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
                <div className="absolute inset-8 border-2 border-amber-400/70 rounded-xl pointer-events-none" />
              </>
            ) : (
              <div className="text-center px-6 text-slate-400 text-xs space-y-2">
                <QrCode className="w-10 h-10 mx-auto text-amber-400/60" />
                <p>Click &ldquo;Start Live Camera&rdquo; to scan physical or phone ID cards with your webcam.</p>
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {cameraError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {cameraError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              processScanValue(manualQuery);
              setManualQuery('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Scan barcode, ID (e.g. 151), or paste QR JSON..."
              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-black cursor-pointer"
            >
              Check In
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100">
            <div className="text-[11px] font-bold text-slate-500 mb-2">Quick Gate Test Check-In</div>
            <div className="flex flex-wrap gap-1.5">
              {cards.slice(0, 5).map((c) => (
                <button
                  key={c.holderId}
                  type="button"
                  onClick={() => processScanValue(c.holderId)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-[#0f1e36] hover:text-white text-slate-800 rounded text-[11px] font-semibold cursor-pointer transition"
                >
                  {c.fullName.split(' ')[0]} ({c.holderId})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scan Result & Live Ledger */}
        <div className="lg:col-span-7 space-y-4">
          {lastOutcome && (
            <div
              className={`rounded-2xl border p-5 shadow-xs flex flex-wrap items-center justify-between gap-4 ${
                lastOutcome.log.status === 'granted'
                  ? 'bg-emerald-50 border-emerald-200'
                  : lastOutcome.log.status === 'flagged'
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-rose-50 border-rose-200'
              }`}
            >
              <div className="flex items-center gap-3">
                {lastOutcome.log.status === 'granted' ? (
                  <ShieldCheck className="w-8 h-8 text-emerald-600 shrink-0" />
                ) : (
                  <ShieldAlert className="w-8 h-8 text-amber-700 shrink-0" />
                )}
                <div>
                  <div className="font-bold text-sm text-[#0f1e36]">{lastOutcome.card.fullName}</div>
                  <div className="text-xs text-slate-700 mt-0.5">{lastOutcome.statusMessage}</div>
                </div>
              </div>
              <div className="text-right font-mono text-xs tabular-nums">
                <div className="font-bold text-slate-800">{lastOutcome.log.timestamp}</div>
                <div className={lastOutcome.clearedPayment ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                  {lastOutcome.clearedPayment ? 'FEES CLEARED' : 'UNPAID BILL ALERT'}
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="font-serif font-bold text-base text-[#0f1e36]">
                Recent Gate Check-In &amp; Attendance Feed
              </h4>
              <span className="text-[11px] font-mono text-slate-500">{logs.length} total entries</span>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Member</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Gate</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {logs.slice(0, 20).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {log.timestamp}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{log.cardHolderName}</div>
                        <div className="text-[10px] text-slate-500">ID: {log.cardHolderId} · {log.gradeOrDept}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] capitalize text-slate-700">
                        {log.scanType.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600">{log.gateLocation}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                            log.status === 'granted'
                              ? 'text-emerald-700'
                              : log.status === 'flagged'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {log.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
