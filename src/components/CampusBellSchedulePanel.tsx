import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Megaphone,
  Plus,
  Trash2,
  Volume2,
  VolumeX
} from 'lucide-react';
import {
  CampusBellConfig,
  CampusBellSlot,
  CampusShiftProfile,
  Language
} from '../types';
import {
  dispatchCampusBellDirective,
  getStoredBellConfig,
  saveCampusBellConfig,
  updateCampusBellProfile
} from '../data/mockData';
import { pickLang } from '../translations';

interface CampusBellSchedulePanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'teacher' | 'student' | 'parent';
  actorName: string;
  onNotify?: (msg: string) => void;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function playCampusBellChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.22);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.22);
      osc.stop(ctx.currentTime + i * 0.22 + 0.68);
    });
  } catch {
    // Ignore blocked audio context when user has not interacted yet
  }
}

export const CampusBellSchedulePanel: React.FC<CampusBellSchedulePanelProps> = ({
  currentLang,
  viewerRole,
  actorName,
  onNotify
}) => {
  const [config, setConfig] = useState<CampusBellConfig>(() => getStoredBellConfig());
  const [now, setNow] = useState<Date>(() => new Date());
  const [directiveTitle, setDirectiveTitle] = useState(config.activeDirectiveTitle);
  const [directiveMessage, setDirectiveMessage] = useState(config.activeDirectiveMessage);
  const [directiveSeverity, setDirectiveSeverity] = useState<'normal' | 'urgent'>(
    config.directiveSeverity
  );

  const [slotOm, setSlotOm] = useState('');
  const [slotEn, setSlotEn] = useState('');
  const [slotStart, setSlotStart] = useState('15:30');
  const [slotEnd, setSlotEnd] = useState('16:00');
  const [slotKind, setSlotKind] = useState<CampusBellSlot['kind']>('class');
  const [toast, setToast] = useState<string | null>(null);
  const lastRungSlotRef = useRef<string>('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    const sync = () => {
      setConfig(getStoredBellConfig());
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener('chilimo:data-updated', sync);
    };
  }, []);

  const activeSlots = useMemo(() => {
    const list = config.schedules[config.activeProfile] || [];
    return [...list].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
  }, [config]);

  const clockState = useMemo(() => {
    const curSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const current = activeSlots.find((s) => {
      const st = toMinutes(s.startTime) * 60;
      const en = toMinutes(s.endTime) * 60;
      return curSeconds >= st && curSeconds < en;
    });
    const nextSlot =
      activeSlots.find((s) => toMinutes(s.startTime) * 60 > curSeconds) || activeSlots[0];

    let targetSec = current
      ? toMinutes(current.endTime) * 60
      : nextSlot
      ? toMinutes(nextSlot.startTime) * 60
      : curSeconds;
    if (targetSec < curSeconds) targetSec += 86400;
    const remainingSec = Math.max(0, targetSec - curSeconds);
    const remH = Math.floor(remainingSec / 3600);
    const remM = Math.floor((remainingSec % 3600) / 60);
    const remS = remainingSec % 60;
    const countdownLabel =
      remH > 0
        ? `${String(remH).padStart(2, '0')}:${String(remM).padStart(2, '0')}:${String(remS).padStart(2, '0')}`
        : `${String(remM).padStart(2, '0')}:${String(remS).padStart(2, '0')}`;

    let progressPct = 0;
    if (current) {
      const span = Math.max(
        1,
        (toMinutes(current.endTime) - toMinutes(current.startTime)) * 60
      );
      progressPct = Math.min(
        100,
        Math.round(((curSeconds - toMinutes(current.startTime) * 60) / span) * 100)
      );
    }

    return { current, nextSlot, countdownLabel, progressPct };
  }, [now, activeSlots]);

  useEffect(() => {
    if (!config.autoChimeEnabled || !clockState.current) return;
    const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (
      clockState.current.startTime === nowHHMM &&
      now.getSeconds() === 0 &&
      lastRungSlotRef.current !== `${clockState.current.id}-${nowHHMM}`
    ) {
      lastRungSlotRef.current = `${clockState.current.id}-${nowHHMM}`;
      playCampusBellChime();
    }
  }, [now, config.autoChimeEnabled, clockState.current]);

  const handleSwitchProfile = (profile: CampusShiftProfile) => {
    const next = updateCampusBellProfile(profile, actorName);
    setConfig(next);
    setDirectiveTitle(next.activeDirectiveTitle);
    setDirectiveMessage(next.activeDirectiveMessage);
    setDirectiveSeverity(next.directiveSeverity);
    const msg = pickLang(
      currentLang,
      `Sagantaan bilbilaa gara "${profile}" jijjiirameera.`,
      `Campus bell schedule switched to "${profile.replace(/_/g, ' ')}".`,
      `የትምህርት ቤት ደወል መርሃግብር ወደ "${profile.replace(/_/g, ' ')}" ተቀይሯል።`
    );
    setToast(msg);
    onNotify?.(msg);
  };

  const handleToggleAutoChime = () => {
    const next = saveCampusBellConfig({
      ...config,
      autoChimeEnabled: !config.autoChimeEnabled,
      updatedBy: actorName
    });
    setConfig(next);
  };

  const handleDispatchDirective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directiveTitle.trim() || !directiveMessage.trim()) return;
    const next = dispatchCampusBellDirective(
      directiveTitle.trim(),
      directiveMessage.trim(),
      directiveSeverity,
      actorName
    );
    setConfig(next);
    const msg = pickLang(
      currentLang,
      'Beeksisni bilbila mooraa gara hundaatti ergameera.',
      'Campus bell & intercom notice broadcast to all portals.',
      'የግቢ ደወል ማስታወቂያ ለሁሉም ተላልፏል።'
    );
    setToast(msg);
    onNotify?.(msg);
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotOm.trim() && !slotEn.trim()) return;
    const newSlot: CampusBellSlot = {
      id: `B-${Date.now().toString().slice(-4)}`,
      labelOm: slotOm.trim() || slotEn.trim(),
      labelEn: slotEn.trim() || slotOm.trim(),
      startTime: slotStart,
      endTime: slotEnd,
      kind: slotKind
    };
    const next = saveCampusBellConfig({
      ...config,
      updatedBy: actorName,
      schedules: {
        ...config.schedules,
        [config.activeProfile]: [...activeSlots, newSlot]
      }
    });
    setConfig(next);
    setSlotOm('');
    setSlotEn('');
  };

  const handleDeleteSlot = (slotId: string) => {
    const next = saveCampusBellConfig({
      ...config,
      updatedBy: actorName,
      schedules: {
        ...config.schedules,
        [config.activeProfile]: activeSlots.filter((s) => s.id !== slotId)
      }
    });
    setConfig(next);
  };

  const profileLabels: Array<{ id: CampusShiftProfile; om: string; en: string; am: string }> = [
    { id: 'regular', om: 'Guyyaa Idilee (P1–P7)', en: 'Regular Full Day (P1–P7)', am: 'መደበኛ ሙሉ ቀን' },
    { id: 'exam_half_day', om: 'Walakkaa Guyyaa Qormaataa', en: 'Exam Half-Day Shift', am: 'የፈተና ግማሽ ቀን' },
    { id: 'assembly_short', om: 'Guyyaa Walgahii Gabaabaa', en: 'Assembly Short Schedule', am: 'የስብሰባ አጭር ቀን' }
  ];

  const timeString = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {pickLang(
              currentLang,
              'Sagantaa Bilbila Dijitaalaa · Shift Automation · Intercom Alert',
              'Digital Campus Bell Automation · Shift Profiles · Live Period Countdown',
              'ዲጂታል የግቢ ደወል ስርዓት · የክፍለ-ጊዜ ቆጣሪ'
            )}
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            {pickLang(
              currentLang,
              'Smart Campus Bell & Routine Automation',
              'Smart Campus Bell & Routine Automation',
              'ስማርት የግቢ ደወል እና የጊዜ ሰሌዳ ስርዓት'
            )}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playCampusBellChime();
              setToast('School bell harmonic chime played.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <BellRing className="w-3.5 h-3.5 text-amber-600" />
            {pickLang(currentLang, 'Bilbila Yaali', 'Test Bell Chime', 'ደወል ሞክር')}
          </button>
          <button
            type="button"
            onClick={handleToggleAutoChime}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              config.autoChimeEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-slate-50 text-slate-600'
            }`}
          >
            {config.autoChimeEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            {config.autoChimeEnabled ? 'Auto-Chime On' : 'Auto-Chime Muted'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="hover:underline">
            Close
          </button>
        </div>
      )}

      <div
        className={`rounded-xl border p-4 flex flex-wrap items-start justify-between gap-3 ${
          config.directiveSeverity === 'urgent'
            ? 'border-amber-300 bg-amber-50'
            : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Megaphone className="w-3.5 h-3.5 text-amber-700" />
            <span>{config.activeDirectiveTitle}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{config.updatedAt}</span>
          </div>
          <p className="text-sm text-slate-800">{config.activeDirectiveMessage}</p>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          By {config.updatedBy}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-xl bg-slate-900 text-white p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              Burayu Campus Master Clock
            </span>
            <span className="font-mono uppercase">{config.activeProfile.replace(/_/g, ' ')}</span>
          </div>

          <div className="my-4">
            <div className="text-4xl sm:text-5xl font-mono font-bold tracking-tight tabular-nums text-white">
              {timeString}
            </div>
            <div className="text-sm text-amber-300 font-medium mt-2">
              {clockState.current
                ? currentLang === 'om'
                  ? clockState.current.labelOm
                  : clockState.current.labelEn
                : pickLang(
                    currentLang,
                    'Yeroo idileen alaa (After Hours)',
                    'Outside Active School Bell Window',
                    'ከመደበኛ የትምህርት ሰዓት ውጭ'
                  )}
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">
                {clockState.current ? 'Next Bell In' : 'Next Scheduled Bell'}
              </span>
              <span className="font-mono font-bold text-amber-400 tabular-nums">
                {clockState.countdownLabel}
                {clockState.nextSlot ? ` · ${clockState.nextSlot.startTime}` : ''}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full transition-all"
                style={{ width: `${clockState.progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {viewerRole === 'admin' && (
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
              {profileLabels.map((prof) => (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => handleSwitchProfile(prof.id)}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    config.activeProfile === prof.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pickLang(currentLang, prof.om, prof.en, prof.am)}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>
                {pickLang(
                  currentLang,
                  'Sagantaa Bilbila Guyyaa',
                  'Active Bell Timeline',
                  'የዕለቱ የደወል ሰሌዳ'
                )}
              </span>
              <span className="tabular-nums">{activeSlots.length} blocks</span>
            </div>

            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {activeSlots.map((slot) => {
                const isActive = clockState.current?.id === slot.id;
                return (
                  <div
                    key={slot.id}
                    className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm ${
                      isActive ? 'bg-amber-50/70' : 'bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {currentLang === 'om' ? slot.labelOm : slot.labelEn}
                      </div>
                      <div className="text-xs text-slate-500 capitalize">
                        {slot.kind} {isActive ? '· Active Now' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {slot.startTime} – {slot.endTime}
                      </span>
                      {viewerRole === 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(slot.id)}
                          aria-label="Remove bell slot"
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {viewerRole === 'admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-slate-200">
          <form
            onSubmit={handleDispatchDirective}
            className="rounded-xl border border-slate-200 p-4 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang(
                currentLang,
                'Beeksisa Intercom & Bell Override Ergi',
                'Campus Intercom & Bell Notice Dispatch',
                'የግቢ ደወል እና ማስታወቂያ መላኪያ'
              )}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={directiveTitle}
                onChange={(e) => setDirectiveTitle(e.target.value)}
                placeholder="Notice Title"
                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <select
                value={directiveSeverity}
                onChange={(e) => setDirectiveSeverity(e.target.value as 'normal' | 'urgent')}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="normal">Normal Notice</option>
                <option value="urgent">Urgent Alert</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={directiveMessage}
              onChange={(e) => setDirectiveMessage(e.target.value)}
              placeholder="Write schedule update for teachers, students & parents..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800"
            >
              <Megaphone className="w-3.5 h-3.5" />
              Broadcast to Campus Portals
            </button>
          </form>

          <form
            onSubmit={handleAddSlot}
            className="rounded-xl border border-slate-200 p-4 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang(
                currentLang,
                'Yeroo Bilbila Haaraa Dabali',
                'Add Custom Bell Slot to Current Shift',
                'አዲስ የደወል ሰዓት ያክሉ'
              )}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={slotOm}
                onChange={(e) => setSlotOm(e.target.value)}
                placeholder="Label (Afaan Oromoo)"
                className="px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
              <input
                type="text"
                value={slotEn}
                onChange={(e) => setSlotEn(e.target.value)}
                placeholder="Label (English)"
                className="px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="time"
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 tabular-nums"
              />
              <input
                type="time"
                value={slotEnd}
                onChange={(e) => setSlotEnd(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 tabular-nums"
              />
              <select
                value={slotKind}
                onChange={(e) => setSlotKind(e.target.value as CampusBellSlot['kind'])}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="class">Class</option>
                <option value="break">Break</option>
                <option value="assembly">Assembly</option>
                <option value="dismissal">Dismissal</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bell Slot
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
