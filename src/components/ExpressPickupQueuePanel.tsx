import React, { useState, useEffect, useMemo } from 'react';
import {
  Car,
  UserCheck,
  Clock,
  Volume2,
  VolumeX,
  Send,
  CheckCircle2,
  MapPin,
  Search,
  RefreshCw,
} from 'lucide-react';
import { ExpressPickupRequest, Language } from '../types';
import {
  getStoredExpressPickupQueue,
  createExpressPickupArrival,
  advanceExpressPickupStatus,
  getStoredUsers,
} from '../data/mockData';

interface ExpressPickupQueuePanelProps {
  currentLang: Language;
  viewerRole: 'parent' | 'teacher' | 'admin';
  actorId: string;
  actorName: string;
  actorPhone?: string;
  linkedStudent?: {
    id: string;
    name: string;
    grade: string;
  };
  onNotify: (msg: string) => void;
}

const COPY = {
  om: {
    title: 'Hiriira Fudhannaa Barataa Saffisaa (Smart Gate Express Pickup)',
    subtitle: 'Maatiin karra yeroo gahan beeksisu; barsiisaan daree keessaa ergee harkaan kenna.',
    parentSignalTitle: 'Karra Gahuukoo Beeksisii (Signal Arrival)',
    gateZone: 'Karra (Gate)',
    mode: 'Haala Dhufaatii',
    car: 'Konkolaataa (Car)',
    bajaj: 'Bajaajii (Bajaj)',
    walkIn: 'Miilaan (Walk-in)',
    eta: 'Daqiiqaa Gahumsaa (ETA)',
    notePlaceholder: 'Bifa konkolaataa / lakkoofsa / dhaamsa gabaabaa...',
    submitBtn: 'Karra Gaheera — Barataa Ergi',
    soundOn: 'Sagalee Beeksisa Banaa',
    soundOff: 'Sagalee Cufaa',
    all: 'Hundaa',
    arrived: 'Karra Gaheera',
    dispatched: 'Daree Baheera',
    handedOver: 'Harkaan Kenname',
    dispatchBtn: 'Daree Keessaa Ergi',
    handoverBtn: 'Harkaan Kenname Mirkaneessi',
    empty: 'Hiriirri fudhannaa ammaaf hin jiru.',
    ticket: 'Tikeettii',
    student: 'Barataa',
    parent: 'Maatii',
    status: 'Haala',
  },
  en: {
    title: 'Smart Gate Express Pickup Queue',
    subtitle: 'Parents signal arrival at Main Gate A or KG Gate B; teachers dispatch students from class.',
    parentSignalTitle: 'Signal Arrival at School Gate',
    gateZone: 'Campus Gate',
    mode: 'Arrival Mode',
    car: 'Car',
    bajaj: 'Bajaj',
    walkIn: 'Walk-in',
    eta: 'ETA (Minutes)',
    notePlaceholder: 'Vehicle color / plate / short gate note...',
    submitBtn: 'Notify Gate & Request Student',
    soundOn: 'Chime On',
    soundOff: 'Chime Muted',
    all: 'All',
    arrived: 'At Gate',
    dispatched: 'Dispatched',
    handedOver: 'Handed Over',
    dispatchBtn: 'Dispatch from Class',
    handoverBtn: 'Confirm Handover',
    empty: 'No express pickup requests matching this filter.',
    ticket: 'Ticket',
    student: 'Student',
    parent: 'Parent',
    status: 'Status',
  },
  am: {
    title: 'ፈጣን የተማሪ መውሰጃ ወረፋ (Smart Gate Express Pickup)',
    subtitle: 'ወላጆች በር ላይ ሲደርሱ ያሳውቃሉ፤ መምህራን ተማሪውን ከክፍል ይልካሉ።',
    parentSignalTitle: 'በር ላይ መድረስዎን ያሳውቁ',
    gateZone: 'የትምህርት ቤት በር',
    mode: 'የመምጫ ሁኔታ',
    car: 'መኪና',
    bajaj: 'ባጃጅ',
    walkIn: 'በእግር',
    eta: 'የመድረሻ ደቂቃ (ETA)',
    notePlaceholder: 'የመኪና ቀለም / ታርጋ / አጭር ማስታወሻ...',
    submitBtn: 'በር ላይ ደርሻለሁ — ተማሪ ይላክ',
    soundOn: 'ድምፅ ክፍት',
    soundOff: 'ድምፅ ዝግ',
    all: 'ሁሉም',
    arrived: 'በር ላይ',
    dispatched: 'ከክፍል ወጥቷል',
    handedOver: 'ተረክቧል',
    dispatchBtn: 'ከክፍል ላክ',
    handoverBtn: 'ርክክብ አረጋግጥ',
    empty: 'በዚህ ማጣሪያ ውስጥ የተመዘገበ የመውሰጃ ጥያቄ የለም።',
    ticket: 'ቲኬት',
    student: 'ተማሪ',
    parent: 'ወላጅ',
    status: 'ሁኔታ',
  },
};

function playSoftGateChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio context restriction
  }
}

export const ExpressPickupQueuePanel: React.FC<ExpressPickupQueuePanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  actorPhone = '0912305111',
  linkedStudent,
  onNotify,
}) => {
  const c = COPY[currentLang];
  const [queue, setQueue] = useState<ExpressPickupRequest[]>(getStoredExpressPickupQueue);
  const [statusFilter, setStatusFilter] = useState<'all' | ExpressPickupRequest['status']>('all');
  const [gateFilter, setGateFilter] = useState<'all' | 'Main Gate A' | 'KG Gate B'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(true);

  const allStudents = useMemo(
    () => getStoredUsers().filter((u) => u.role === 'student'),
    []
  );
  const defaultStu = linkedStudent || {
    id: allStudents[0]?.id || '151',
    name: allStudents[0]?.name || 'Biqila Tolera Gemeda',
    grade: allStudents[0]?.departmentOrGrade || 'Grade 7 - Section B',
  };

  const [selectedStudentId, setSelectedStudentId] = useState<string>(defaultStu.id);
  const [gateZone, setGateZone] = useState<'Main Gate A' | 'KG Gate B'>(
    defaultStu.grade.toLowerCase().includes('kg') ? 'KG Gate B' : 'Main Gate A'
  );
  const [arrivalMode, setArrivalMode] = useState<'car' | 'bajaj' | 'walk_in'>('car');
  const [etaMinutes, setEtaMinutes] = useState<number>(2);
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    const sync = () => {
      setQueue(getStoredExpressPickupQueue());
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const counts = useMemo(() => {
    const base =
      viewerRole === 'parent'
        ? queue.filter((q) => q.parentId === actorId || q.studentId === defaultStu.id)
        : queue;
    return {
      arrived: base.filter((q) => q.status === 'arrived').length,
      dispatched: base.filter((q) => q.status === 'dispatched_from_class').length,
      handed: base.filter((q) => q.status === 'handed_over').length,
    };
  }, [queue, viewerRole, actorId, defaultStu.id]);

  const filteredQueue = useMemo(() => {
    return queue.filter((item) => {
      if (viewerRole === 'parent' && item.parentId !== actorId && item.studentId !== defaultStu.id) {
        return false;
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (gateFilter !== 'all' && item.gateZone !== gateFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.studentName.toLowerCase().includes(q) ||
          item.parentName.toLowerCase().includes(q) ||
          item.queueTicket.toLowerCase().includes(q) ||
          item.gradeLevel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [queue, viewerRole, actorId, defaultStu.id, statusFilter, gateFilter, searchQuery]);

  const handleParentArrivalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = allStudents.find((s) => s.id === selectedStudentId) || {
      id: defaultStu.id,
      name: defaultStu.name,
      departmentOrGrade: defaultStu.grade,
    };
    const created = createExpressPickupArrival({
      parentId: actorId,
      parentName: actorName,
      parentPhone: actorPhone,
      studentId: stu.id,
      studentName: stu.name,
      gradeLevel: stu.departmentOrGrade || defaultStu.grade,
      arrivalMode,
      gateZone,
      etaMinutes: Math.max(0, Number(etaMinutes) || 0),
      note,
    });
    if (chimeEnabled) playSoftGateChime();
    setNote('');
    onNotify(`${created.queueTicket}: ${created.studentName} (${created.gateZone})`);
  };

  const handleStatusStep = (id: string, nextStatus: 'dispatched_from_class' | 'handed_over') => {
    const updated = advanceExpressPickupStatus(id, nextStatus, actorName);
    if (!updated) return;
    if (chimeEnabled) playSoftGateChime();
    onNotify(
      nextStatus === 'dispatched_from_class'
        ? `${updated.queueTicket}: ${updated.studentName} -> ${updated.gateZone}`
        : `${updated.queueTicket}: ${updated.studentName} (${c.handedOver})`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Metrics Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                <Car className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0f1e36]">{c.title}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">{c.subtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setChimeEnabled((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {chimeEnabled ? <Volume2 className="w-4 h-4 text-emerald-600" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              <span>{chimeEnabled ? c.soundOn : c.soundOff}</span>
            </button>
            <button
              type="button"
              onClick={() => setQueue(getStoredExpressPickupQueue())}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {/* Clean Tabular Summary Counters */}
        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">{c.arrived}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0f1e36] mt-0.5">{counts.arrived}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200/80">
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800">{c.dispatched}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0f1e36] mt-0.5">{counts.dispatched}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">{c.handedOver}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0f1e36] mt-0.5">{counts.handed}</div>
          </div>
        </div>
      </div>

      {/* Parent Signal Arrival Form (also usable by Admin front desk for walk-in dispatch) */}
      {(viewerRole === 'parent' || viewerRole === 'admin') && (
        <form
          onSubmit={handleParentArrivalSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#0f1e36] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-600" />
              <span>{c.parentSignalTitle}</span>
            </h4>
            <span className="text-xs font-mono text-slate-500">{actorName}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{c.student}</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                disabled={viewerRole === 'parent' && Boolean(linkedStudent)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              >
                {viewerRole === 'parent' && linkedStudent ? (
                  <option value={linkedStudent.id}>
                    {linkedStudent.name} ({linkedStudent.grade})
                  </option>
                ) : (
                  allStudents.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.name} ({stu.departmentOrGrade || 'Grade 7'})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{c.gateZone}</label>
              <select
                value={gateZone}
                onChange={(e) => setGateZone(e.target.value as 'Main Gate A' | 'KG Gate B')}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              >
                <option value="Main Gate A">Main Gate A (Grades 1–8)</option>
                <option value="KG Gate B">KG Gate B (Montessori KG 1–3)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{c.mode}</label>
              <select
                value={arrivalMode}
                onChange={(e) => setArrivalMode(e.target.value as 'car' | 'bajaj' | 'walk_in')}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              >
                <option value="car">{c.car}</option>
                <option value="bajaj">{c.bajaj}</option>
                <option value="walk_in">{c.walkIn}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">{c.eta}</label>
              <input
                type="number"
                min={0}
                max={30}
                value={etaMinutes}
                onChange={(e) => setEtaMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={c.notePlaceholder}
              className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white text-xs font-bold rounded-lg transition cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5 text-amber-400" />
              <span>{c.submitBtn}</span>
            </button>
          </div>
        </form>
      )}

      {/* Queue Controls & Live Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'arrived', 'dispatched_from_class', 'handed_over'] as const).map((st) => {
              const label =
                st === 'all'
                  ? c.all
                  : st === 'arrived'
                  ? c.arrived
                  : st === 'dispatched_from_class'
                  ? c.dispatched
                  : c.handedOver;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#0f1e36] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={gateFilter}
              onChange={(e) => setGateFilter(e.target.value as 'all' | 'Main Gate A' | 'KG Gate B')}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
            >
              <option value="all">{c.gateZone}: {c.all}</option>
              <option value="Main Gate A">Main Gate A</option>
              <option value="KG Gate B">KG Gate B</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket / student..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 w-44 sm:w-52"
              />
            </div>
          </div>
        </div>

        {filteredQueue.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">{c.empty}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">{c.ticket}</th>
                  <th className="py-3 px-4">{c.student}</th>
                  <th className="py-3 px-4">{c.parent}</th>
                  <th className="py-3 px-4">{c.gateZone}</th>
                  <th className="py-3 px-4">{c.status}</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQueue.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-[#0f1e36] tabular-nums">
                      {row.queueTicket}
                      <div className="text-[10px] font-normal text-slate-400">
                        {new Date(row.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{row.studentName}</div>
                      <div className="text-[11px] text-slate-500">{row.gradeLevel}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{row.parentName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{row.parentPhone}</div>
                      {row.note && <div className="text-[11px] text-slate-500 italic mt-0.5">{row.note}</div>}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{row.gateZone}</div>
                      <div className="text-[11px] text-slate-500 uppercase">
                        {row.arrivalMode.replace('_', '-')} • {row.etaMinutes}m
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {row.status === 'arrived' && (
                        <span className="inline-flex items-center gap-1.5 text-amber-800 font-bold">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>{c.arrived}</span>
                        </span>
                      )}
                      {row.status === 'dispatched_from_class' && (
                        <span className="inline-flex items-center gap-1.5 text-sky-800 font-bold">
                          <Send className="w-3.5 h-3.5 text-sky-600" />
                          <span>{c.dispatched}</span>
                        </span>
                      )}
                      {row.status === 'handed_over' && (
                        <span className="inline-flex items-center gap-1.5 text-emerald-800 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{c.handedOver}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {viewerRole !== 'parent' ? (
                        <div className="inline-flex items-center gap-1.5">
                          {row.status === 'arrived' && (
                            <button
                              type="button"
                              onClick={() => handleStatusStep(row.id, 'dispatched_from_class')}
                              className="px-3 py-1.5 rounded-lg bg-[#0f1e36] hover:bg-[#1a3156] text-white text-[11px] font-bold cursor-pointer"
                            >
                              {c.dispatchBtn}
                            </button>
                          )}
                          {row.status === 'dispatched_from_class' && (
                            <button
                              type="button"
                              onClick={() => handleStatusStep(row.id, 'handed_over')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {c.handoverBtn}
                            </button>
                          )}
                          {row.status === 'handed_over' && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{row.handedOverBy || 'Done'}</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {row.dispatchedBy ? `Dispatched: ${row.dispatchedBy}` : 'Waiting teacher'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
