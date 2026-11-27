import React, { useMemo, useState } from 'react';
import {
  LayoutGrid,
  CheckCircle2,
  Clock,
  XCircle,
  ShieldAlert,
  Users,
  Shuffle,
  Download,
  Save,
  Bus,
  HeartPulse,
  UserPlus,
  Trash2
} from 'lucide-react';
import {
  AbsenceStreakRecord,
  ClassroomSeatAssignment,
  ClassroomSeatLayout,
  Language
} from '../types';
import {
  commitSeatMapRollCall,
  getStoredAbsenceStreaks,
  getStoredReportCards,
  getStoredSeatLayouts,
  getStoredStudentAllergies,
  getStoredUsers,
  saveClassroomSeatLayout
} from '../data/mockData';

interface ClassroomSeatMapPanelProps {
  currentLang: Language;
  viewerName: string;
  onNotify?: (msg: string) => void;
}

const GRADE_OPTIONS = [
  'KG 1',
  'KG 2',
  'KG 3',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8'
];

export const ClassroomSeatMapPanel: React.FC<ClassroomSeatMapPanelProps> = ({
  currentLang,
  viewerName,
  onNotify
}) => {
  const [layouts, setLayouts] = useState<ClassroomSeatLayout[]>(() => getStoredSeatLayouts());
  const [selectedGrade, setSelectedGrade] = useState<string>('Grade 7');
  const [mode, setMode] = useState<'roll_call' | 'design'>('roll_call');
  const [assigningSeatIdx, setAssigningSeatIdx] = useState<number | null>(null);
  const [roomInput, setRoomInput] = useState<string>('Room 14 · Block B (Burayu Campus)');
  const [gridDims, setGridDims] = useState<{ rows: number; cols: number }>({ rows: 4, cols: 5 });
  const [absenceStreaks, setAbsenceStreaks] = useState<AbsenceStreakRecord[]>(() =>
    getStoredAbsenceStreaks()
  );
  const [recentAlerted, setRecentAlerted] = useState<AbsenceStreakRecord[]>([]);

  const allUsers = useMemo(() => getStoredUsers(), []);
  const allergies = useMemo(() => getStoredStudentAllergies(), []);
  const reportCards = useMemo(() => getStoredReportCards(), []);

  const gradeStudents = useMemo(() => {
    const matched = allUsers.filter(
      (u) =>
        u.role === 'student' &&
        (u.departmentOrGrade || '').toLowerCase().includes(selectedGrade.toLowerCase())
    );
    return matched.length > 0 ? matched : allUsers.filter((u) => u.role === 'student');
  }, [allUsers, selectedGrade]);

  const activeLayout: ClassroomSeatLayout = useMemo(() => {
    const found = layouts.find((l) => l.gradeLevel === selectedGrade);
    if (found) return found;
    return {
      gradeLevel: selectedGrade,
      roomName: roomInput || `${selectedGrade} Classroom`,
      rows: gridDims.rows,
      cols: gridDims.cols,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      updatedBy: viewerName,
      seats: []
    };
  }, [layouts, selectedGrade, roomInput, gridDims, viewerName]);

  const handleGradeChange = (grade: string) => {
    setSelectedGrade(grade);
    setAssigningSeatIdx(null);
    const found = layouts.find((l) => l.gradeLevel === grade);
    if (found) {
      setRoomInput(found.roomName);
      setGridDims({ rows: found.rows, cols: found.cols });
    } else {
      setRoomInput(`${grade} Homeroom · Burayu Campus`);
      setGridDims({ rows: 4, cols: 5 });
    }
  };

  const totalDesks = activeLayout.rows * activeLayout.cols;

  const updateActiveLayout = (nextSeats: ClassroomSeatAssignment[], extra?: Partial<ClassroomSeatLayout>) => {
    const next: ClassroomSeatLayout = {
      ...activeLayout,
      ...extra,
      roomName: extra?.roomName ?? roomInput,
      rows: extra?.rows ?? gridDims.rows,
      cols: extra?.cols ?? gridDims.cols,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      updatedBy: viewerName,
      seats: nextSeats
    };
    const allNext = saveClassroomSeatLayout(next);
    setLayouts(allNext);
  };

  const cycleAttendance = (seatIdx: number) => {
    const seat = activeLayout.seats.find((s) => s.seatIndex === seatIdx);
    if (!seat) return;
    const order: Array<'present' | 'late' | 'absent' | 'permission'> = [
      'present',
      'late',
      'absent',
      'permission'
    ];
    const current = seat.attendanceToday || 'present';
    const nextStatus = order[(order.indexOf(current) + 1) % order.length];
    const nextSeats = activeLayout.seats.map((s) =>
      s.seatIndex === seatIdx ? { ...s, attendanceToday: nextStatus } : s
    );
    updateActiveLayout(nextSeats);
  };

  const assignStudentToSeat = (seatIdx: number, studentId: string) => {
    const stu = allUsers.find((u) => u.id === studentId);
    if (!stu) return;
    const filtered = activeLayout.seats.filter(
      (s) => s.seatIndex !== seatIdx && s.studentId !== studentId
    );
    filtered.push({
      seatIndex: seatIdx,
      studentId: stu.id,
      studentName: stu.name,
      attendanceToday: 'present'
    });
    updateActiveLayout(filtered);
    setAssigningSeatIdx(null);
    onNotify?.(`${stu.name} teessoo #${seatIdx + 1} irratti ramadameera.`);
  };

  const clearSeat = (seatIdx: number) => {
    const nextSeats = activeLayout.seats.filter((s) => s.seatIndex !== seatIdx);
    updateActiveLayout(nextSeats);
    setAssigningSeatIdx(null);
  };

  const handleAutoSeat = (strategy: 'alphabetical' | 'smart_mix') => {
    const scoreById = new Map<string, number>();
    for (const rc of reportCards) {
      scoreById.set(rc.studentId, rc.averagePercentage);
    }

    let ordered = [...gradeStudents];
    if (strategy === 'alphabetical') {
      ordered.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      ordered.sort((a, b) => (scoreById.get(b.id) ?? 75) - (scoreById.get(a.id) ?? 75));
      const mixed: typeof ordered = [];
      let left = 0;
      let right = ordered.length - 1;
      while (left <= right) {
        mixed.push(ordered[left++]);
        if (left <= right) mixed.push(ordered[right--]);
      }
      ordered = mixed;
    }

    const capacity = gridDims.rows * gridDims.cols;
    const nextSeats: ClassroomSeatAssignment[] = ordered.slice(0, capacity).map((stu, idx) => ({
      seatIndex: idx,
      studentId: stu.id,
      studentName: stu.name,
      attendanceToday: 'present'
    }));

    updateActiveLayout(nextSeats, { rows: gridDims.rows, cols: gridDims.cols, roomName: roomInput });
    onNotify?.(
      strategy === 'smart_mix'
        ? `Teessoon daree ${selectedGrade} qabxii madaaluun ofiin qophaa'eera.`
        : `Teessoon daree ${selectedGrade} tartiiba maqaan qophaa'eera.`
    );
  };

  const handleSaveRollCall = () => {
    const res = commitSeatMapRollCall(activeLayout, viewerName);
    setAbsenceStreaks(getStoredAbsenceStreaks());
    setRecentAlerted(res.alertedStudents);
    if (res.alertedStudents.length > 0) {
      const names = res.alertedStudents.map((s) => `${s.studentName} (${s.consecutiveDays}d)`).join(', ');
      onNotify?.(
        currentLang === 'om'
          ? `Argamni barattootaa ${res.savedCount} galmaa'eera! Akeekkachiisi walitti aansuu guyyaa 2+: ${names}`
          : `Roll call saved (${res.savedCount}). Urgent consecutive-absence alert sent for: ${names}`
      );
      return;
    }
    onNotify?.(
      currentLang === 'om'
        ? `Argamni barattootaa ${res.savedCount} kaartaa teessoo irraa galmaa'eera!`
        : `Roll call saved to attendance ledger for ${res.savedCount} seated students.`
    );
  };

  const handleDownloadChartPng = () => {
    const cols = activeLayout.cols;
    const rows = activeLayout.rows;
    const width = 1280;
    const height = 190 + rows * 145;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#0f1e36';
    ctx.fillRect(0, 0, width, 110);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('CHILIMO ACADEMY BURAYU · CLASSROOM SEATING CHART', 40, 38);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px serif';
    ctx.fillText(`${activeLayout.gradeLevel} — ${activeLayout.roomName}`, 40, 78);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px monospace';
    ctx.fillText(`Updated: ${activeLayout.updatedAt} · Teacher: ${viewerName}`, width - 480, 76);

    // Chalkboard bar
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(width / 2 - 220, 126, 440, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('CHALKBOARD / WHITEBOARD (FRONT OF CLASS)', width / 2 - 155, 147);

    const padX = 40;
    const gap = 16;
    const cellW = (width - padX * 2 - gap * (cols - 1)) / cols;
    const cellH = 120;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const x = padX + c * (cellW + gap);
        const y = 178 + r * (cellH + gap);
        const seat = activeLayout.seats.find((s) => s.seatIndex === idx);

        ctx.fillStyle = seat ? '#ffffff' : '#f1f5f9';
        ctx.strokeStyle = seat ? '#cbd5e1' : '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.strokeRect(x, y, cellW, cellH);

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`DESK #${idx + 1}`, x + 12, y + 24);

        if (seat) {
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 15px sans-serif';
          ctx.fillText(seat.studentName.slice(0, 20), x + 12, y + 54);
          ctx.fillStyle = '#475569';
          ctx.font = '12px monospace';
          ctx.fillText(`ID: ${seat.studentId} · ${(seat.attendanceToday || 'present').toUpperCase()}`, x + 12, y + 80);
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '13px sans-serif';
          ctx.fillText('Empty Desk', x + 12, y + 58);
        }
      }
    }

    const link = document.createElement('a');
    link.download = `chilimo-seat-map-${activeLayout.gradeLevel.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify?.(`Kaartaan teessoo ${activeLayout.gradeLevel} PNGn buufameera!`);
  };

  const occupiedCount = activeLayout.seats.length;
  const presentCount = activeLayout.seats.filter((s) => (s.attendanceToday || 'present') === 'present').length;
  const lateCount = activeLayout.seats.filter((s) => s.attendanceToday === 'late').length;
  const absentCount = activeLayout.seats.filter((s) => s.attendanceToday === 'absent').length;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-amber-600" />
            <span>
              {currentLang === 'om'
                ? 'Kaartaa Teessoo Daree & Argama (Classroom Seat Map)'
                : 'Interactive Classroom Seat Map & Roll-Call'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeLayout.roomName} · Updated {activeLayout.updatedAt} · {occupiedCount}/{totalDesks} Desks Occupied
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('roll_call');
                setAssigningSeatIdx(null);
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'roll_call' ? 'bg-white text-[#0f1e36] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {currentLang === 'om' ? 'Argama Tuquun (Roll Call)' : 'Visual Roll Call'}
            </button>
            <button
              type="button"
              onClick={() => setMode('design')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'design' ? 'bg-white text-[#0f1e36] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {currentLang === 'om' ? 'Teessoo Qindeessi (Arrange)' : 'Seat Designer'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadChartPng}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Chart PNG</span>
          </button>

          <button
            type="button"
            onClick={handleSaveRollCall}
            className="px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5 text-amber-400" />
            <span>{currentLang === 'om' ? 'Argama Olkaa’i' : 'Save Roll Call'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">Seated Students</div>
          <div className="text-2xl font-mono font-bold text-[#0f1e36] tabular-nums mt-1">
            {occupiedCount} / {totalDesks}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-emerald-700 font-semibold">Present (Argama)</div>
          <div className="text-2xl font-mono font-bold text-emerald-700 tabular-nums mt-1">
            {presentCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-amber-700 font-semibold">Late (Ture)</div>
          <div className="text-2xl font-mono font-bold text-amber-700 tabular-nums mt-1">
            {lateCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-rose-700 font-semibold">Absent (Hafe)</div>
          <div className="text-2xl font-mono font-bold text-rose-700 tabular-nums mt-1">
            {absentCount}
          </div>
        </div>
      </div>

      {/* Consecutive Absence Alert Banner */}
      {(recentAlerted.length > 0 || absenceStreaks.some((s) => s.consecutiveDays >= 2)) && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Consecutive Absence Alert (2+ Days):{' '}
              {(recentAlerted.length > 0
                ? recentAlerted
                : absenceStreaks.filter((s) => s.consecutiveDays >= 2)
              )
                .map((s) => `${s.studentName} (${s.consecutiveDays} days)`)
                .join(' · ')}
            </span>
          </div>
          <span className="font-mono text-[11px] font-bold text-rose-700">
            Parent Notification Dispatched
          </span>
        </div>
      )}

      {/* Grade, Room & Auto-Arrange Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kutaa (Grade)</label>
            <select
              value={selectedGrade}
              onChange={(e) => handleGradeChange(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
            >
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Daree / Room</label>
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value)}
              onBlur={() => updateActiveLayout(activeLayout.seats, { roomName: roomInput })}
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 w-56"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Desk Grid</label>
            <select
              value={`${gridDims.rows}x${gridDims.cols}`}
              onChange={(e) => {
                const [r, c] = e.target.value.split('x').map(Number);
                setGridDims({ rows: r, cols: c });
                updateActiveLayout(activeLayout.seats, { rows: r, cols: c });
              }}
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-800"
            >
              <option value="4x5">4 Rows × 5 Cols (20 Desks)</option>
              <option value="5x6">5 Rows × 6 Cols (30 Desks)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleAutoSeat('alphabetical')}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Auto-Seat A–Z</span>
          </button>
          <button
            type="button"
            onClick={() => handleAutoSeat('smart_mix')}
            className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-700" />
            <span>Smart Mix (Peer Pairing)</span>
          </button>
        </div>
      </div>

      {/* Classroom Desk Canvas */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="max-w-md mx-auto mb-5 py-2 px-4 bg-[#0f1e36] text-white text-center rounded-lg text-xs font-bold tracking-wide">
          BLACKBOARD / WHITEBOARD · FRONT OF CLASSROOM
        </div>

        <div
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${activeLayout.cols}, minmax(0, 1fr))`
          }}
        >
          {Array.from({ length: totalDesks }).map((_, idx) => {
            const seat = activeLayout.seats.find((s) => s.seatIndex === idx);
            const stuUser = seat ? allUsers.find((u) => u.id === seat.studentId) : undefined;
            const allergy = seat
              ? allergies.find((a) => a.studentId === seat.studentId)
              : undefined;
            const att = seat?.attendanceToday || 'present';

            const statusStyles = !seat
              ? 'bg-slate-50 border-dashed border-slate-300 text-slate-400 hover:border-slate-400'
              : att === 'present'
              ? 'bg-emerald-50/60 border-emerald-300 text-slate-900 hover:bg-emerald-50'
              : att === 'late'
              ? 'bg-amber-50/70 border-amber-300 text-slate-900 hover:bg-amber-50'
              : att === 'absent'
              ? 'bg-rose-50/70 border-rose-300 text-slate-900 hover:bg-rose-50'
              : 'bg-sky-50/70 border-sky-300 text-slate-900 hover:bg-sky-50';

            return (
              <div
                key={idx}
                onClick={() => {
                  if (mode === 'roll_call' && seat) {
                    cycleAttendance(idx);
                  } else {
                    setAssigningSeatIdx(assigningSeatIdx === idx ? null : idx);
                  }
                }}
                className={`min-h-[112px] p-3 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between ${statusStyles}`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono text-slate-500">
                  <span className="font-bold tabular-nums">#{idx + 1}</span>
                  {seat && (
                    <span className="inline-flex items-center gap-1 font-bold text-[10px]">
                      {att === 'present' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                      {att === 'late' && <Clock className="w-3.5 h-3.5 text-amber-600" />}
                      {att === 'absent' && <XCircle className="w-3.5 h-3.5 text-rose-600" />}
                      {att === 'permission' && <ShieldAlert className="w-3.5 h-3.5 text-sky-600" />}
                      <span className="uppercase">{att}</span>
                    </span>
                  )}
                </div>

                {seat ? (
                  <div className="my-1.5">
                    <div className="font-bold text-xs text-slate-900 truncate" title={seat.studentName}>
                      {seat.studentName}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                      ID {seat.studentId}
                    </div>
                  </div>
                ) : (
                  <div className="my-auto text-center text-[11px] font-medium text-slate-400">
                    {mode === 'design' ? '+ Assign Student' : 'Empty Desk'}
                  </div>
                )}

                {seat && (
                  <div className="pt-1.5 border-t border-slate-200/70 flex items-center justify-between text-[10px] text-slate-600 gap-1 truncate">
                    <span className="inline-flex items-center gap-1 truncate">
                      <Bus className="w-3 h-3 shrink-0 text-slate-400" />
                      {stuUser?.busIdAssigned || 'Pickup'}
                    </span>
                    {allergy && (
                      <span
                        className="inline-flex items-center gap-0.5 text-rose-700 font-bold shrink-0"
                        title={allergy.allergens}
                      >
                        <HeartPulse className="w-3 h-3" />
                        Alert
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Seat Assignment Selector */}
        {assigningSeatIdx !== null && (
          <div className="mt-5 p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0f1e36]">
              <UserPlus className="w-4 h-4 text-amber-600" />
              <span>Assign Student to Desk #{assigningSeatIdx + 1}:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) assignStudentToSeat(assigningSeatIdx, e.target.value);
                }}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800"
              >
                <option value="">Select student in {selectedGrade}...</option>
                {gradeStudents.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name} (ID {stu.id})
                  </option>
                ))}
              </select>

              {activeLayout.seats.some((s) => s.seatIndex === assigningSeatIdx) && (
                <button
                  type="button"
                  onClick={() => clearSeat(assigningSeatIdx)}
                  className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vacate Desk</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAssigningSeatIdx(null)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
