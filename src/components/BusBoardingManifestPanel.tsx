import React, { useMemo, useState } from 'react';
import {
  Bus,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  Search,
  UserCheck,
  XCircle
} from 'lucide-react';
import { BusBoardingEvent, Language } from '../types';
import {
  BUS_TRACKING_DATA,
  getStoredBusBoardingEvents,
  getStoredBuses,
  getStoredUsers,
  recordBusBoardingEvent
} from '../data/mockData';
import { pickLang } from '../translations';

interface BusBoardingManifestPanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'parent';
  actorName: string;
  linkedStudentId?: string;
  onNotify?: (msg: string) => void;
}

export const BusBoardingManifestPanel: React.FC<BusBoardingManifestPanelProps> = ({
  currentLang,
  viewerRole,
  actorName,
  linkedStudentId,
  onNotify
}) => {
  const buses = useMemo(() => getStoredBuses(), []);
  const allStudents = useMemo(
    () => getStoredUsers().filter((u) => u.role === 'student'),
    []
  );

  const [events, setEvents] = useState<BusBoardingEvent[]>(() =>
    getStoredBusBoardingEvents()
  );
  const [selectedBusId, setSelectedBusId] = useState<string>(buses[0]?.id || 'BUS-01');
  const [direction, setDirection] = useState<BusBoardingEvent['direction']>('morning_pickup');
  const [stopName, setStopName] = useState<string>(
    buses[0]?.stops[0] || 'Gefersa Nono Junction'
  );
  const [qrLookup, setQrLookup] = useState<string>('');

  const activeBus = useMemo(
    () => buses.find((b) => b.id === selectedBusId) || buses[0],
    [buses, selectedBusId]
  );

  const stopOptions = useMemo(() => {
    const tracking = BUS_TRACKING_DATA.find((t) => t.busId === selectedBusId);
    const trackingStops = tracking ? tracking.stops.map((s) => s.name) : [];
    const fleetStops = activeBus?.stops || [];
    return Array.from(new Set([...fleetStops, ...trackingStops]));
  }, [selectedBusId, activeBus]);

  const manifestStudents = useMemo(() => {
    const assigned = allStudents.filter((s) => s.busIdAssigned === selectedBusId);
    const pool = assigned.length > 0 ? assigned : allStudents;
    const q = qrLookup.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        (s.departmentOrGrade || '').toLowerCase().includes(q)
    );
  }, [allStudents, selectedBusId, qrLookup]);

  const visibleEvents = useMemo(() => {
    if (viewerRole === 'parent' && linkedStudentId) {
      return events.filter((e) => e.studentId === linkedStudentId);
    }
    return events.filter((e) => e.busId === selectedBusId);
  }, [events, viewerRole, linkedStudentId, selectedBusId]);

  const handleRecordStatus = (
    student: { id: string; name: string; departmentOrGrade?: string },
    boardingStatus: BusBoardingEvent['boardingStatus']
  ) => {
    const updated = recordBusBoardingEvent({
      busId: selectedBusId,
      routeTitle: activeBus?.routeTitle || selectedBusId,
      studentId: student.id,
      studentName: student.name,
      gradeLevel: student.departmentOrGrade || 'Grade 7',
      direction,
      boardingStatus,
      stopName: stopName || stopOptions[0] || 'Burayu Campus Gate',
      recordedBy: actorName
    });
    setEvents(updated);
    window.dispatchEvent(new CustomEvent('chilimo:data-updated', { detail: { key: 'bus_boarding' } }));
    const label =
      boardingStatus === 'boarded'
        ? pickLang(currentLang, 'baasii yaabbateera', 'boarded', 'ተሳፍሯል')
        : boardingStatus === 'dropped_off'
        ? pickLang(currentLang, 'nagaa bu’eera', 'dropped off', 'ወርዷል')
        : pickLang(currentLang, 'hin argamne (absent)', 'marked absent', 'አልተገኘም');
    onNotify?.(
      `${student.name} — ${label}. Live parent notification dispatched.`
    );
  };

  const handleQuickQrCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = qrLookup.trim();
    if (!raw) return;
    let targetId = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.id) targetId = String(parsed.id);
    } catch {
      const match = raw.match(/\b(\d{2,5})\b/);
      if (match) targetId = match[1];
    }
    const stu = allStudents.find(
      (s) => s.id === targetId || s.name.toLowerCase().includes(raw.toLowerCase())
    );
    if (!stu) {
      onNotify?.(`No student matched ID/QR "${raw}".`);
      return;
    }
    handleRecordStatus(
      stu,
      direction === 'morning_pickup' ? 'boarded' : 'dropped_off'
    );
    setQrLookup('');
  };

  if (viewerRole === 'parent') {
    const latestEvent = visibleEvents[0];
    const tracking = BUS_TRACKING_DATA[0];
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h4 className="font-serif text-base font-bold text-[#0f1e36] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-700" />
              <span>
                {pickLang(
                  currentLang,
                  'Hordoffii Yaabbannaa fi Bu’insa Baasii Barataa',
                  'Live Bus Boarding & Drop-Off Check-Ins',
                  'የትምህርት ቤት ባስ መሳፈር እና መውረድ መዝገብ'
                )}
              </span>
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Driver: {tracking?.driverName} ({tracking?.driverPhone}) · {tracking?.routeTitle}
            </p>
          </div>
          {latestEvent && (
            <span
              className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                latestEvent.boardingStatus === 'absent'
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              Latest: {latestEvent.boardingStatus.replace('_', ' ').toUpperCase()} @ {latestEvent.stopName}
            </span>
          )}
        </div>

        {visibleEvents.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            No bus boarding scans logged for your child today yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleEvents.slice(0, 8).map((ev) => (
              <div
                key={ev.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      ev.boardingStatus === 'absent'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {ev.boardingStatus === 'absent' ? (
                      <XCircle className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="font-bold text-slate-900">
                      {ev.busId} · {ev.boardingStatus === 'boarded' ? 'Boarded Safely' : ev.boardingStatus === 'dropped_off' ? 'Dropped Off Safely' : 'Missed Stop / Absent'}
                    </div>
                    <div className="text-slate-500 flex items-center gap-2 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {ev.stopName}
                      </span>
                      <span>·</span>
                      <span>{ev.direction === 'morning_pickup' ? 'Morning Pickup' : 'Afternoon Drop-off'}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums text-slate-500">
                  <div className="font-semibold text-slate-700">{ev.timestamp}</div>
                  <div className="text-[11px]">{ev.recordedBy}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
              <Bus className="w-5 h-5 text-amber-600" />
              <span>
                {pickLang(
                  currentLang,
                  'To’annoo Yaabbannaa Baasii QR & Beeksisa Maatii',
                  'School Bus QR Boarding Manifest & Parent Alerts',
                  'የትምህርት ቤት ባስ QR መሳፈሪያ እና የወላጅ ማሳወቂያ'
                )}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeBus?.routeTitle} · Driver: {activeBus?.driverName} ({activeBus?.driverPhone})
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setDirection('morning_pickup')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                direction === 'morning_pickup'
                  ? 'bg-white text-[#0f1e36] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Morning Pickup
            </button>
            <button
              type="button"
              onClick={() => setDirection('afternoon_dropoff')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                direction === 'afternoon_dropoff'
                  ? 'bg-white text-[#0f1e36] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Afternoon Drop-Off
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Bus Route
            </label>
            <select
              value={selectedBusId}
              onChange={(e) => {
                const nextBus = e.target.value;
                setSelectedBusId(nextBus);
                const found = buses.find((b) => b.id === nextBus);
                if (found?.stops[0]) setStopName(found.stops[0]);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
            >
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} · {b.routeTitle}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Current Stop / Station
            </label>
            <select
              value={stopName}
              onChange={(e) => setStopName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
            >
              {stopOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleQuickQrCheckIn} className="md:col-span-5 flex gap-2">
            <div className="relative flex-1">
              <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={qrLookup}
                onChange={(e) => setQrLookup(e.target.value)}
                placeholder="Scan QR payload, Student ID, or Name..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span>Quick Scan</span>
            </button>
          </form>
        </div>
      </div>

      {/* Manifest & Live Check-in Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Student Manifest Check-in Table */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#0f1e36]">
              Assigned Route Manifest ({manifestStudents.length})
            </h4>
            <span className="text-[11px] font-mono text-slate-500">
              Instant Parent Alert Enabled
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {manifestStudents.map((stu) => {
              const latest = events.find(
                (ev) => ev.studentId === stu.id && ev.busId === selectedBusId
              );
              return (
                <div
                  key={stu.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">{stu.name}</div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      ID {stu.id} · {stu.departmentOrGrade || 'Grade 7'}
                      {latest ? ` · Last: ${latest.boardingStatus.replace('_', ' ')} (${latest.timestamp})` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRecordStatus(stu, 'boarded')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Boarded
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecordStatus(stu, 'dropped_off')}
                      className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Dropped Off
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecordStatus(stu, 'absent')}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Absent
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Boarding Event Ledger */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#0f1e36] flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Boarding Event Ledger</span>
            </h4>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {visibleEvents.length} log(s)
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
            {visibleEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No boarding events recorded for {selectedBusId} yet.
              </div>
            ) : (
              visibleEvents.map((ev) => (
                <div key={ev.id} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{ev.studentName}</div>
                    <div className="text-slate-500 mt-0.5">
                      {ev.stopName} ·{' '}
                      <span
                        className={`font-bold ${
                          ev.boardingStatus === 'absent'
                            ? 'text-rose-700'
                            : ev.boardingStatus === 'dropped_off'
                            ? 'text-sky-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {ev.boardingStatus.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                    <div>{ev.timestamp}</div>
                    <div>{ev.direction === 'morning_pickup' ? 'AM Pickup' : 'PM Drop'}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
