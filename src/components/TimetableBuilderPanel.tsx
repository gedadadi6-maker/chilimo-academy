import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  Printer,
  Trash2,
  Sparkles
} from 'lucide-react';
import { ClassPeriodSchedule, Language } from '../types';
import { getStoredPeriods, getStoredSubjects, saveAllPeriods } from '../data/mockData';
import { pickLang } from '../translations';

interface TimetableBuilderPanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'teacher' | 'student' | 'parent';
  filterGrade?: string;
  filterTeacherName?: string;
  onNotify?: (msg: string) => void;
}

const DAYS: Array<{ key: string; label: string }> = [
  { key: 'Monday', label: 'Wixata (Mon)' },
  { key: 'Tuesday', label: 'Kibxata (Tue)' },
  { key: 'Wednesday', label: 'Roobii (Wed)' },
  { key: 'Thursday', label: 'Kamisa (Thu)' },
  { key: 'Friday', label: 'Jimaata (Fri)' }
];

const PERIOD_SLOTS: Array<{ num: number; time: string }> = [
  { num: 1, time: '08:00 - 08:45 AM' },
  { num: 2, time: '08:50 - 09:35 AM' },
  { num: 3, time: '10:05 - 10:50 AM' },
  { num: 4, time: '10:55 - 11:40 AM' },
  { num: 5, time: '11:45 - 12:30 PM' },
  { num: 6, time: '01:30 - 02:15 PM' },
  { num: 7, time: '02:20 - 03:05 PM' }
];

const GRADES = [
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

function normalizeDay(day: string): string {
  const d = day.toLowerCase();
  if (d.includes('wix') || d.includes('mon')) return 'Monday';
  if (d.includes('kib') || d.includes('tue')) return 'Tuesday';
  if (d.includes('roo') || d.includes('wed')) return 'Wednesday';
  if (d.includes('kam') || d.includes('thu')) return 'Thursday';
  if (d.includes('jim') || d.includes('fri')) return 'Friday';
  return day;
}

function normalizeGrade(raw?: string): string {
  if (!raw) return 'Grade 7';
  const match = GRADES.find((g) => raw.toLowerCase().includes(g.toLowerCase()));
  return match || 'Grade 7';
}

export const TimetableBuilderPanel: React.FC<TimetableBuilderPanelProps> = ({
  currentLang,
  viewerRole,
  filterGrade,
  filterTeacherName,
  onNotify
}) => {
  const [periods, setPeriods] = useState<ClassPeriodSchedule[]>(() => getStoredPeriods());
  const subjects = useMemo(() => getStoredSubjects(), []);
  const [selectedGrade, setSelectedGrade] = useState<string>(() => normalizeGrade(filterGrade));
  const [viewMode, setViewMode] = useState<'by_grade' | 'by_teacher'>(
    viewerRole === 'teacher' ? 'by_teacher' : 'by_grade'
  );
  const [teacherFilter, setTeacherFilter] = useState<string>(filterTeacherName || 'ALL');

  // Add/Edit slot form
  const [editingDay, setEditingDay] = useState<string>('Monday');
  const [editingPeriod, setEditingPeriod] = useState<number>(1);
  const [formSubject, setFormSubject] = useState<string>(subjects[0]?.name || 'Afaan Oromoo & Ogbarruu');
  const [formCode, setFormCode] = useState<string>(subjects[0]?.code || 'AFO-7');
  const [formTeacher, setFormTeacher] = useState<string>('Barsiisaa Chala M.');
  const [formRoom, setFormRoom] = useState<string>('Room 201');
  const [showSlotEditor, setShowSlotEditor] = useState<boolean>(false);

  // Detect clashes across entire school timetable
  const clashReport = useMemo(() => {
    const teacherMap = new Map<string, ClassPeriodSchedule[]>();
    const roomMap = new Map<string, ClassPeriodSchedule[]>();

    for (const p of periods) {
      const dayNorm = normalizeDay(p.dayOfWeek);
      const tKey = `${dayNorm}|${p.periodNumber}|${p.teacherName.trim().toLowerCase()}`;
      const rKey = `${dayNorm}|${p.periodNumber}|${p.roomNumber.trim().toLowerCase()}`;
      teacherMap.set(tKey, [...(teacherMap.get(tKey) || []), p]);
      roomMap.set(rKey, [...(roomMap.get(rKey) || []), p]);
    }

    const conflictingIds = new Set<string>();
    const messages: string[] = [];

    for (const [, list] of teacherMap.entries()) {
      if (list.length > 1) {
        list.forEach((item) => conflictingIds.add(item.id));
        messages.push(
          `Teacher clash on ${normalizeDay(list[0].dayOfWeek)} Period ${list[0].periodNumber}: ${list[0].teacherName} booked in ${list.map((i) => i.gradeLevel).join(' & ')}`
        );
      }
    }

    for (const [, list] of roomMap.entries()) {
      if (list.length > 1) {
        list.forEach((item) => conflictingIds.add(item.id));
        messages.push(
          `Room clash on ${normalizeDay(list[0].dayOfWeek)} Period ${list[0].periodNumber}: ${list[0].roomNumber} booked for ${list.map((i) => i.gradeLevel).join(' & ')}`
        );
      }
    }

    return { conflictingIds, messages };
  }, [periods]);

  const distinctTeachers = useMemo(() => {
    const set = new Set<string>();
    periods.forEach((p) => set.add(p.teacherName));
    subjects.forEach((s) => set.add(s.teacherName));
    return Array.from(set);
  }, [periods, subjects]);

  const visiblePeriods = useMemo(() => {
    if (viewMode === 'by_teacher') {
      const target = (filterTeacherName || teacherFilter).toLowerCase();
      if (target === 'all') return periods;
      return periods.filter(
        (p) =>
          p.teacherName.toLowerCase().includes(target.split(' ')[0]) ||
          p.teacherName.toLowerCase() === target
      );
    }
    return periods.filter((p) => p.gradeLevel.toLowerCase() === selectedGrade.toLowerCase());
  }, [periods, viewMode, selectedGrade, teacherFilter, filterTeacherName]);

  const handleOpenCellEditor = (day: string, periodNum: number, existing?: ClassPeriodSchedule) => {
    if (viewerRole !== 'admin') return;
    setEditingDay(day);
    setEditingPeriod(periodNum);
    if (existing) {
      setFormSubject(existing.subjectName);
      setFormCode(existing.subjectCode);
      setFormTeacher(existing.teacherName);
      setFormRoom(existing.roomNumber);
    }
    setShowSlotEditor(true);
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const slotMeta = PERIOD_SLOTS.find((s) => s.num === editingPeriod) || PERIOD_SLOTS[0];
    const nextEntry: ClassPeriodSchedule = {
      id: `PRD-${selectedGrade.replace(/\s+/g, '')}-${editingDay.slice(0, 3)}-${editingPeriod}`,
      gradeLevel: selectedGrade,
      dayOfWeek: editingDay,
      periodNumber: editingPeriod,
      periodTime: slotMeta.time,
      subjectName: formSubject,
      subjectCode: formCode,
      teacherName: formTeacher,
      roomNumber: formRoom
    };

    const filtered = periods.filter(
      (p) =>
        !(
          p.gradeLevel.toLowerCase() === selectedGrade.toLowerCase() &&
          normalizeDay(p.dayOfWeek) === editingDay &&
          p.periodNumber === editingPeriod
        )
    );
    const updated = [...filtered, nextEntry];
    setPeriods(updated);
    saveAllPeriods(updated);
    setShowSlotEditor(false);
    onNotify?.(`Timetable slot saved for ${selectedGrade} (${editingDay} · Period ${editingPeriod}).`);
  };

  const handleDeleteSlot = (id: string) => {
    if (viewerRole !== 'admin') return;
    const updated = periods.filter((p) => p.id !== id);
    setPeriods(updated);
    saveAllPeriods(updated);
    onNotify?.('Timetable slot removed.');
  };

  const handleAutoSeedWeek = () => {
    if (viewerRole !== 'admin') return;
    const existingKeys = new Set(
      periods
        .filter((p) => p.gradeLevel.toLowerCase() === selectedGrade.toLowerCase())
        .map((p) => `${normalizeDay(p.dayOfWeek)}|${p.periodNumber}`)
    );

    const gradeSubjects = subjects.filter((s) =>
      s.gradeLevel.toLowerCase().includes(selectedGrade.toLowerCase().split(' ')[0])
    );
    const pool = gradeSubjects.length > 0 ? gradeSubjects : subjects.slice(0, 5);
    const additions: ClassPeriodSchedule[] = [];

    DAYS.forEach((d, dIdx) => {
      PERIOD_SLOTS.slice(0, 6).forEach((slot, sIdx) => {
        const key = `${d.key}|${slot.num}`;
        if (existingKeys.has(key)) return;
        const sub = pool[(dIdx + sIdx) % pool.length];
        additions.push({
          id: `PRD-${selectedGrade.replace(/\s+/g, '')}-${d.key.slice(0, 3)}-${slot.num}-${Date.now().toString().slice(-3)}`,
          gradeLevel: selectedGrade,
          dayOfWeek: d.key,
          periodNumber: slot.num,
          periodTime: slot.time,
          subjectName: sub.name,
          subjectCode: sub.code,
          teacherName: sub.teacherName,
          roomNumber: selectedGrade.startsWith('KG') ? 'KG Activity Room' : `Room ${selectedGrade.replace(/\D/g, '') || '1'}01`
        });
      });
    });

    if (additions.length === 0) {
      onNotify?.(`${selectedGrade} already has a complete Mon–Fri schedule.`);
      return;
    }

    const updated = [...periods, ...additions];
    setPeriods(updated);
    saveAllPeriods(updated);
    onNotify?.(`Auto-populated ${additions.length} weekly timetable slots for ${selectedGrade}.`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-600" />
            <h3 className="font-serif text-lg font-bold text-[#0f1e36]">
              {pickLang(
                currentLang,
                'Sagantaa Barnootaa Torbanii & To’annaa Walitti Bu’iinsaa (Weekly Timetable)',
                'Weekly Class Timetable & Conflict Checker',
                'ሳምንታዊ የትምህርት ሰሌዳ እና ግጭት መቆጣጠሪያ'
              )}
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Monday–Friday periods 1–7 with automatic teacher and classroom double-booking clash alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewerRole === 'admin' && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('by_grade')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  viewMode === 'by_grade' ? 'bg-[#0f1e36] text-white' : 'text-slate-600'
                }`}
              >
                By Grade
              </button>
              <button
                type="button"
                onClick={() => setViewMode('by_teacher')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  viewMode === 'by_teacher' ? 'bg-[#0f1e36] text-white' : 'text-slate-600'
                }`}
              >
                By Teacher
              </button>
            </div>
          )}

          {viewMode === 'by_grade' ? (
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              disabled={viewerRole === 'student' || viewerRole === 'parent'}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          ) : (
            viewerRole === 'admin' && (
              <select
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="ALL">All Teachers</option>
                {distinctTeachers.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            )
          )}

          {viewerRole === 'admin' && viewMode === 'by_grade' && (
            <button
              type="button"
              onClick={handleAutoSeedWeek}
              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Fill Missing Week</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Clash Checker Banner */}
      {viewerRole === 'admin' && (
        clashReport.messages.length > 0 ? (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5 text-xs text-rose-900">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>{clashReport.messages.length} Timetable Conflict(s) Detected Across Grades</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {clashReport.messages.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2 print:hidden">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Zero Teacher or Room Double-Booking Conflicts Detected.</span>
          </div>
        )
      )}

      {/* Weekly Matrix Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
        <table className="w-full text-left border-collapse min-w-[780px] text-xs">
          <thead>
            <tr className="bg-[#0f1e36] text-white">
              <th className="py-3 px-3 w-36 font-mono text-[11px]">Period &amp; Time</th>
              {DAYS.map((d) => (
                <th key={d.key} className="py-3 px-3 font-serif text-xs">{d.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {PERIOD_SLOTS.map((slot) => (
              <tr key={slot.num} className="align-top">
                <td className="p-3 bg-slate-50 border-r border-slate-200 font-mono tabular-nums">
                  <div className="font-black text-[#0f1e36]">Period {slot.num}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{slot.time}</div>
                </td>
                {DAYS.map((d) => {
                  const matches = visiblePeriods.filter(
                    (p) => normalizeDay(p.dayOfWeek) === d.key && p.periodNumber === slot.num
                  );
                  const entry = matches[0];
                  const hasClash = matches.some((m) => clashReport.conflictingIds.has(m.id));
                  return (
                    <td
                      key={d.key}
                      className={`p-2 border-r border-slate-100 last:border-r-0 ${
                        hasClash ? 'bg-rose-50/70' : ''
                      }`}
                    >
                      {matches.length > 0 ? (
                        <div className="space-y-1.5">
                          {matches.map((m) => (
                            <div
                              key={m.id}
                              onClick={() => handleOpenCellEditor(d.key, slot.num, m)}
                              className={`p-2 rounded-lg border transition ${
                                viewerRole === 'admin' ? 'cursor-pointer hover:border-amber-400' : ''
                              } ${
                                clashReport.conflictingIds.has(m.id)
                                  ? 'bg-rose-100/80 border-rose-300'
                                  : 'bg-slate-50 border-slate-200'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <span className="font-bold text-[#0f1e36] leading-tight">
                                  {m.subjectName}
                                </span>
                                {viewerRole === 'admin' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteSlot(m.id);
                                    }}
                                    className="text-slate-400 hover:text-rose-600 cursor-pointer print:hidden"
                                    title="Remove slot"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-amber-800 font-bold mt-0.5">
                                {m.subjectCode} · {viewMode === 'by_teacher' ? m.gradeLevel : m.roomNumber}
                              </div>
                              <div className="text-[10px] text-slate-600 truncate mt-0.5">
                                {m.teacherName}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : viewerRole === 'admin' && viewMode === 'by_grade' ? (
                        <button
                          type="button"
                          onClick={() => handleOpenCellEditor(d.key, slot.num, entry)}
                          className="w-full h-14 rounded-lg border border-dashed border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 text-slate-400 hover:text-amber-800 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition print:hidden"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      ) : (
                        <div className="h-14 flex items-center justify-center text-[10px] text-slate-300">
                          —
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Admin Slot Editor Modal */}
      {showSlotEditor && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSlot}
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h4 className="font-serif font-bold text-base text-[#0f1e36]">
                {selectedGrade} · {editingDay} · Period {editingPeriod}
              </h4>
              <button
                type="button"
                onClick={() => setShowSlotEditor(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Code</label>
                <input
                  type="text"
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Room / Lab</label>
                <input
                  type="text"
                  value={formRoom}
                  onChange={(e) => setFormRoom(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Assigned Teacher</label>
              <input
                type="text"
                value={formTeacher}
                onChange={(e) => setFormTeacher(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSlotEditor(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0f1e36] text-white rounded-lg font-bold cursor-pointer"
              >
                Save Timetable Slot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
