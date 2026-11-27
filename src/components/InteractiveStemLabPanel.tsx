import React, { useEffect, useState } from 'react';
import {
  Atom,
  Play,
  Pause,
  RotateCcw,
  Sun,
  Droplets,
  Zap,
  Compass,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { Language } from '../types';

interface InteractiveStemLabPanelProps {
  currentLang: Language;
  onNotify?: (msg: string) => void;
}

type LabExperiment = 'photosynthesis' | 'ohms_circuit' | 'pendulum';

export const InteractiveStemLabPanel: React.FC<InteractiveStemLabPanelProps> = ({
  currentLang
}) => {
  const [experiment, setExperiment] = useState<LabExperiment>('photosynthesis');
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [tick, setTick] = useState<number>(0);

  // Exp 1: Photosynthesis & Xylem/Phloem Transport
  const [sunlightPct, setSunlightPct] = useState<number>(80);
  const [soilMoisturePct, setSoilMoisturePct] = useState<number>(70);
  const [co2Ppm, setCo2Ppm] = useState<number>(420);

  // Exp 2: Hydroelectric & Ohm's Circuit
  const [voltageV, setVoltageV] = useState<number>(12);
  const [resistanceOhm, setResistanceOhm] = useState<number>(6);

  // Exp 3: Pendulum & Gravity
  const [lengthCm, setLengthCm] = useState<number>(100);
  const [gravityMs2, setGravityMs2] = useState<number>(9.81);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isRunning || prefersReduced) return;

    let rafId = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTick((t) => t + dt);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning]);

  // Derived Scientific Calculations
  const co2Factor = Math.min(1, co2Ppm / 600);
  const photoRatePct = Math.round(
    Math.min(100, (sunlightPct / 100) * (soilMoisturePct / 100) * co2Factor * 125)
  );
  const oxygenMlMin = Number((photoRatePct * 0.42).toFixed(1));
  const plantNominal = soilMoisturePct >= 25 && sunlightPct >= 20;

  const currentAmp = Number((voltageV / Math.max(1, resistanceOhm)).toFixed(2));
  const powerWatt = Number((voltageV * currentAmp).toFixed(1));
  const circuitOverload = currentAmp > 8;

  const lengthM = lengthCm / 100;
  const periodSec = Number((2 * Math.PI * Math.sqrt(lengthM / gravityMs2)).toFixed(2));
  const omega = Math.sqrt(gravityMs2 / lengthM);
  const angleRad = isRunning ? 0.45 * Math.cos(omega * tick) : 0.45;
  const bobX = 240 + Math.sin(angleRad) * (lengthCm * 1.15);
  const bobY = 42 + Math.cos(angleRad) * (lengthCm * 1.15);

  const handleReset = () => {
    setSunlightPct(80);
    setSoilMoisturePct(70);
    setCo2Ppm(420);
    setVoltageV(12);
    setResistanceOhm(6);
    setLengthCm(100);
    setGravityMs2(9.81);
    setTick(0);
    setIsRunning(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Experiment Selector */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
            <Atom className="w-5 h-5 text-amber-600" />
            <span>
              {currentLang === 'om'
                ? 'Laabii Saayinsii fi Herregaa Dijitaalaa (Virtual STEM Lab)'
                : 'Interactive Virtual Science & Math Laboratory'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Adjust physical variables live and inspect real-time equations, particle flows, and state feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setExperiment('photosynthesis')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              experiment === 'photosynthesis'
                ? 'bg-white text-[#0f1e36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Droplets className="w-3.5 h-3.5 text-sky-600" />
            <span>Biology: Photosynthesis &amp; Xylem</span>
          </button>
          <button
            type="button"
            onClick={() => setExperiment('ohms_circuit')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              experiment === 'ohms_circuit'
                ? 'bg-white text-[#0f1e36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            <span>Physics: Ohm’s Law Circuit</span>
          </button>
          <button
            type="button"
            onClick={() => setExperiment('pendulum')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              experiment === 'pendulum'
                ? 'bg-white text-[#0f1e36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-emerald-600" />
            <span>Mechanics: Gravity Pendulum</span>
          </button>
        </div>
      </div>

      {/* Two-Zone Educational Sandbox: Left Stage (7 cols) + Right Control Deck (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT ZONE: INTERACTIVE STAGE */}
        <div className="lg:col-span-7 bg-[#0f172a] rounded-xl border border-slate-800 p-5 text-white flex flex-col justify-between min-h-[390px]">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="text-xs font-mono text-slate-300">
              {experiment === 'photosynthesis' && '6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂'}
              {experiment === 'ohms_circuit' && 'V = I × R   ·   P = V × I'}
              {experiment === 'pendulum' && 'T = 2π √(L / g)'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsRunning((r) => !r)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isRunning ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Interactive SVG Canvas */}
          <div className="my-4 flex-1 flex items-center justify-center">
            {experiment === 'photosynthesis' && (
              <svg viewBox="0 0 480 280" className="w-full max-w-lg h-auto">
                {/* Sky & Soil */}
                <rect x="0" y="0" width="480" height="215" fill="#0f172a" />
                <rect x="0" y="215" width="480" height="65" fill="#291d14" />

                {/* Sun Glow scaled by sunlight */}
                <circle
                  cx="415"
                  cy="52"
                  r={18 + sunlightPct * 0.14}
                  fill="#f59e0b"
                  opacity={0.2 + (sunlightPct / 100) * 0.75}
                />
                <text x="385" y="96" fill="#fbbf24" fontSize="11" fontFamily="monospace">
                  LIGHT {sunlightPct}%
                </text>

                {/* Trunk & Roots */}
                <path
                  d="M225,215 L225,115 L255,115 L255,215 Z"
                  fill="#78350f"
                />
                <path
                  d="M225,215 Q195,245 165,260 M240,215 Q240,250 238,270 M255,215 Q285,245 315,260"
                  stroke="#92400e"
                  strokeWidth="4"
                  fill="none"
                />

                {/* Canopy Leaves */}
                <ellipse
                  cx="240"
                  cy="95"
                  rx="92"
                  ry="55"
                  fill={plantNominal ? '#059669' : '#854d0e'}
                  opacity="0.92"
                />

                {/* Animated Xylem (Water Up - Sky Blue) & Phloem (Sugar Down - Marigold) */}
                {[0, 1, 2, 3].map((i) => {
                  const speed = Math.max(0.1, soilMoisturePct / 100);
                  const yWater = 212 - (((tick * 48 * speed + i * 28) % 112));
                  const ySugar = 100 + (((tick * 40 * (photoRatePct / 100) + i * 28) % 112));
                  return (
                    <g key={i}>
                      {soilMoisturePct > 5 && (
                        <circle cx="233" cy={yWater} r="4" fill="#38bdf8" />
                      )}
                      {photoRatePct > 5 && (
                        <circle cx="247" cy={ySugar} r="4" fill="#facc15" />
                      )}
                    </g>
                  );
                })}

                {/* Oxygen Bubbles Exiting Leaf Canopy */}
                {photoRatePct > 10 &&
                  [0, 1, 2].map((b) => {
                    const bx = 175 + b * 62;
                    const by = 68 - ((tick * 24 + b * 14) % 46);
                    return (
                      <g key={b}>
                        <circle cx={bx} cy={by} r="6" fill="none" stroke="#34d399" strokeWidth="1.5" />
                        <text x={bx - 7} y={by + 3} fill="#34d399" fontSize="8" fontFamily="monospace">
                          O₂
                        </text>
                      </g>
                    );
                  })}

                <text x="16" y="248" fill="#38bdf8" fontSize="11" fontFamily="monospace">
                  ● Xylem Water: {soilMoisturePct}%
                </text>
                <text x="16" y="266" fill="#facc15" fontSize="11" fontFamily="monospace">
                  ● Phloem Glucose Output: {photoRatePct}%
                </text>
              </svg>
            )}

            {experiment === 'ohms_circuit' && (
              <svg viewBox="0 0 480 280" className="w-full max-w-lg h-auto">
                {/* Circuit Wire Loop */}
                <rect
                  x="75"
                  y="55"
                  width="330"
                  height="170"
                  rx="16"
                  fill="none"
                  stroke="#475569"
                  strokeWidth="6"
                />

                {/* Battery / Hydro Source on Left */}
                <rect x="46" y="106" width="58" height="68" rx="8" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
                <text x="58" y="136" fill="#fbbf24" fontSize="12" fontWeight="bold" fontFamily="monospace">
                  {voltageV}V
                </text>
                <text x="56" y="156" fill="#cbd5e1" fontSize="9" fontFamily="monospace">
                  SOURCE
                </text>

                {/* Resistor on Bottom */}
                <rect x="185" y="206" width="110" height="38" rx="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
                <text x="206" y="229" fill="#38bdf8" fontSize="12" fontWeight="bold" fontFamily="monospace">
                  R = {resistanceOhm} Ω
                </text>

                {/* Load Bulb on Top */}
                <circle
                  cx="240"
                  cy="55"
                  r={18 + Math.min(24, powerWatt * 0.25)}
                  fill={circuitOverload ? '#ef4444' : '#facc15'}
                  opacity={Math.min(0.95, 0.15 + currentAmp * 0.12)}
                />
                <circle cx="240" cy="55" r="16" fill="#1e293b" stroke="#fbbf24" strokeWidth="2.5" />
                <text x="220" y="59" fill="#fde047" fontSize="11" fontWeight="bold" fontFamily="monospace">
                  {powerWatt}W
                </text>

                {/* Moving Electron Pulses along Loop */}
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const perimeter = 1000;
                  const dist = ((tick * Math.min(340, currentAmp * 42) + idx * (perimeter / 6)) % perimeter);
                  let ex = 75;
                  let ey = 55;
                  if (dist < 330) {
                    ex = 75 + dist;
                    ey = 55;
                  } else if (dist < 500) {
                    ex = 405;
                    ey = 55 + (dist - 330);
                  } else if (dist < 830) {
                    ex = 405 - (dist - 500);
                    ey = 225;
                  } else {
                    ex = 75;
                    ey = 225 - (dist - 830);
                  }
                  return (
                    <circle
                      key={idx}
                      cx={ex}
                      cy={ey}
                      r="4.5"
                      fill={circuitOverload ? '#f87171' : '#38bdf8'}
                    />
                  );
                })}
              </svg>
            )}

            {experiment === 'pendulum' && (
              <svg viewBox="0 0 480 280" className="w-full max-w-lg h-auto">
                {/* Support Beam & Vertical Reference */}
                <line x1="120" y1="42" x2="360" y2="42" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
                <line x1="240" y1="42" x2="240" y2="250" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />

                {/* Pendulum Arm & Bob */}
                <line x1="240" y1="42" x2={bobX} y2={bobY} stroke="#cbd5e1" strokeWidth="3" />
                <circle cx={bobX} cy={bobY} r="18" fill="#f59e0b" stroke="#fef3c7" strokeWidth="2" />
                <text x={bobX - 10} y={bobY + 4} fill="#0f172a" fontSize="11" fontWeight="bold" fontFamily="monospace">
                  1kg
                </text>

                <text x="20" y="255" fill="#94a3b8" fontSize="11" fontFamily="monospace">
                  Length L = {lengthCm} cm ({lengthM.toFixed(2)} m) · g = {gravityMs2} m/s²
                </text>
              </svg>
            )}
          </div>

          {/* Dual-Coded Status Bar */}
          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-mono tabular-nums text-slate-200">
              {experiment === 'photosynthesis' &&
                `O₂ Release: ${oxygenMlMin} mL/min · Efficiency: ${photoRatePct}%`}
              {experiment === 'ohms_circuit' &&
                `Current I = ${currentAmp} A · Power P = ${powerWatt} W`}
              {experiment === 'pendulum' &&
                `Oscillation Period T = ${periodSec} sec`}
            </div>

            <div>
              {experiment === 'photosynthesis' &&
                (plantNominal ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>NOMINAL PHOTOSYNTHESIS</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>LOW WATER / LIGHT STRESS</span>
                  </span>
                ))}

              {experiment === 'ohms_circuit' &&
                (!circuitOverload ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>NOMINAL LOAD (&le; 8 A)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-400 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>OVERCURRENT ALERT (&gt; 8 A)</span>
                  </span>
                ))}

              {experiment === 'pendulum' && (
                <span className="inline-flex items-center gap-1 text-sky-400 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>HARMONIC MOTION ACTIVE</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: LAB CONTROLS & BILINGUAL CONCEPT DECK */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h4 className="font-serif text-base font-bold text-[#0f1e36] pb-2 border-b border-slate-100">
              Experimental Variables
            </h4>

            {experiment === 'photosynthesis' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Sun className="w-3.5 h-3.5 text-amber-600" />
                      Sunlight Intensity
                    </span>
                    <span className="font-mono tabular-nums font-bold">{sunlightPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sunlightPct}
                    onChange={(e) => setSunlightPct(Number(e.target.value))}
                    className="w-full accent-amber-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="w-3.5 h-3.5 text-sky-600" />
                      Soil Moisture (Xylem Supply)
                    </span>
                    <span className="font-mono tabular-nums font-bold">{soilMoisturePct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={soilMoisturePct}
                    onChange={(e) => setSoilMoisturePct(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Atmospheric CO₂ Level</span>
                    <span className="font-mono tabular-nums font-bold">{co2Ppm} ppm</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={800}
                    step={20}
                    value={co2Ppm}
                    onChange={(e) => setCo2Ppm(Number(e.target.value))}
                    className="w-full accent-emerald-600"
                  />
                </div>
              </div>
            )}

            {experiment === 'ohms_circuit' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Source Voltage (V)</span>
                    <span className="font-mono tabular-nums font-bold">{voltageV} V</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={24}
                    value={voltageV}
                    onChange={(e) => setVoltageV(Number(e.target.value))}
                    className="w-full accent-amber-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Resistor Load (R)</span>
                    <span className="font-mono tabular-nums font-bold">{resistanceOhm} Ω</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={resistanceOhm}
                    onChange={(e) => setResistanceOhm(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </div>
              </div>
            )}

            {experiment === 'pendulum' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Pendulum String Length (L)</span>
                    <span className="font-mono tabular-nums font-bold">{lengthCm} cm</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={170}
                    value={lengthCm}
                    onChange={(e) => setLengthCm(Number(e.target.value))}
                    className="w-full accent-amber-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Gravity Preset (g)</span>
                    <span className="font-mono tabular-nums font-bold">{gravityMs2} m/s²</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {[
                      { label: 'Earth 9.81', val: 9.81 },
                      { label: 'Mars 3.71', val: 3.71 },
                      { label: 'Moon 1.62', val: 1.62 }
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setGravityMs2(preset.val)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                          gravityMs2 === preset.val
                            ? 'bg-[#0f1e36] text-white border-[#0f1e36]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bilingual Concept Callout */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
            <div className="font-bold text-[#0f1e36]">
              {currentLang === 'om' ? 'Ibsa Barnootaa (Concept Summary):' : 'Curriculum Concept Note:'}
            </div>
            <p className="text-slate-600 leading-relaxed">
              {experiment === 'photosynthesis' &&
                (currentLang === 'om'
                  ? 'Zaayilamiin bishaan hidda irraa ol-baasa; Filooyamiin ammoo sukaara fotosinteesisiin qophaa’e gara kutaa biqiltuu hundaatti raabsa.'
                  : 'Xylem vessels pull soil water upward while sunlight splits H₂O to generate oxygen (O₂) and phloem sugar.')}
              {experiment === 'ohms_circuit' &&
                (currentLang === 'om'
                  ? 'Seera Ohm keessatti qarqabni elektirikii (Voltage) yoo dabalu ykn ittiisni (Resistance) yoo hir’atu ya’insi elektirikii (Current) ni dabala.'
                  : 'By Ohm’s Law (I = V / R), lowering resistance sharply boosts current and heat dissipation (P = V × I).')}
              {experiment === 'pendulum' &&
                (currentLang === 'om'
                  ? 'Yeroon marsaa pendulum (Period T) dheerina funyoo (L) fi harkisa lafaa (g) irratti hundaa’a malee ulfaatina dhagaa irratti hin hundaa’u.'
                  : 'Pendulum swing period T depends solely on string length L and gravity g — independent of bob mass.')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
