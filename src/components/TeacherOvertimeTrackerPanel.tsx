import React, { useState, useEffect, useMemo } from 'react';
import { Wallet, Plus, CheckCircle2, Download, Banknote } from 'lucide-react';
import { Language, TeacherOvertimeEntry } from '../types';
import {
  getStoredTeacherOvertime,
  addTeacherOvertimeEntry,
  updateTeacherOvertimeStatus,
  getStoredUsers,
} from '../data/mockData';

interface TeacherOvertimeTrackerPanelProps {
  currentLang: Language;
  viewerRole: 'teacher' | 'admin';
  actorId: string;
  actorName: string;
  actorDepartment?: string;
  onNotify: (msg: string) => void;
}

const TYPE_LABELS: Record<TeacherOvertimeEntry['entryType'], { om: string; en: string; am: string }> = {
  overtime_period: { om: 'Wayitii Dabalataa', en: 'Extra Class Periods', am: 'ተጨማሪ ክፍለ ጊዜ' },
  club_advisor: { om: 'Gorsaa Gumii', en: 'Club Advising', am: 'የክበብ አማካሪነት' },
  exam_prep_duty: { om: 'Qophii Qormaataa (G8)', en: 'Exam Prep Tutorial', am: 'የፈተና ዝግጅት' },
  transport_escort: { om: 'Hordoffii Geejjibaa', en: 'Bus Escort Duty', am: 'የአውቶቡስ ክትትል' },
  merit_bonus: { om: 'Badhaasa Ga’umsaa', en: 'Merit Bonus', am: 'የብቃት ቦነስ' },
};

export const TeacherOvertimeTrackerPanel: React.FC<TeacherOvertimeTrackerPanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  actorDepartment = 'Academics',
  onNotify,
}) => {
  const [entries, setEntries] = useState<TeacherOvertimeEntry[]>(getStoredTeacherOvertime);
  const [statusFilter, setStatusFilter] = useState<'all' | TeacherOvertimeEntry['status']>('all');

  const teachers = useMemo(() => getStoredUsers().filter((u) => u.role === 'teacher'), []);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    viewerRole === 'teacher' ? actorId : teachers[0]?.id || '153'
  );
  const [entryType, setEntryType] = useState<TeacherOvertimeEntry['entryType']>('overtime_period');
  const [hoursOrSessions, setHoursOrSessions] = useState<number>(4);
  const [rateEtb, setRateEtb] = useState<number>(250);
  const [monthLabel, setMonthLabel] = useState<string>('Bitootessa 2026 (March)');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    const sync = () => setEntries(getStoredTeacherOvertime());
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const scopedEntries = useMemo(() => {
    return entries.filter((e) => {
      if (viewerRole === 'teacher' && e.teacherId !== actorId) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      return true;
    });
  }, [entries, viewerRole, actorId, statusFilter]);

  const totals = useMemo(() => {
    const base = viewerRole === 'teacher' ? entries.filter((e) => e.teacherId === actorId) : entries;
    return {
      pending: base.filter((e) => e.status === 'pending').reduce((s, e) => s + e.totalEtb, 0),
      approved: base.filter((e) => e.status === 'approved').reduce((s, e) => s + e.totalEtb, 0),
      paid: base.filter((e) => e.status === 'paid').reduce((s, e) => s + e.totalEtb, 0),
    };
  }, [entries, viewerRole, actorId]);

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const targetTeacher =
      viewerRole === 'teacher'
        ? { id: actorId, name: actorName, departmentOrGrade: actorDepartment }
        : teachers.find((t) => t.id === selectedTeacherId) || {
            id: actorId,
            name: actorName,
            departmentOrGrade: actorDepartment,
          };

    const created = addTeacherOvertimeEntry({
      teacherId: targetTeacher.id,
      teacherName: targetTeacher.name,
      department: targetTeacher.departmentOrGrade || 'General Academics',
      entryType,
      hoursOrSessions: Math.max(1, Number(hoursOrSessions) || 1),
      rateEtb: Math.max(50, Number(rateEtb) || 50),
      monthLabel,
      notes,
      recordedBy: actorName,
    });
    setNotes('');
    onNotify(`${created.teacherName}: ${created.totalEtb.toLocaleString()} ETB logged (${created.status})`);
  };

  const handleStatusChange = (id: string, nextStatus: 'approved' | 'paid') => {
    const updated = updateTeacherOvertimeStatus(id, nextStatus, actorName);
    if (!updated) return;
    onNotify(
      nextStatus === 'paid'
        ? `${updated.teacherName}: ${updated.totalEtb.toLocaleString()} ETB paid & synced to Finance Audit`
        : `${updated.teacherName}: ${updated.totalEtb.toLocaleString()} ETB approved`
    );
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Teacher', 'Department', 'Type', 'Hours/Sessions', 'Rate(ETB)', 'Total(ETB)', 'Month', 'Status', 'Notes'];
    const rows = scopedEntries.map((r) => [
      r.id,
      r.teacherName,
      r.department,
      r.entryType,
      String(r.hoursOrSessions),
      String(r.rateEtb),
      String(r.totalEtb),
      r.monthLabel,
      r.status,
      (r.notes || '').replace(/"/g, '""'),
    ]);
    const csv = [headers, ...rows].map((row) => row.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chilimo-teacher-overtime-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Overtime CSV exported');
  };

  const titleText =
    currentLang === 'om'
      ? 'Hordoffii Overtime, Boonasii & Durgoo Barsiisotaa'
      : currentLang === 'am'
      ? 'የመምህራን የትርፍ ሰዓት፣ ቦነስ እና አበል መከታተያ'
      : 'Teacher Overtime, Bonus & Allowance Tracker';

  return (
    <div className="space-y-6">
      {/* Header & Totals */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <Wallet className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0f1e36]">{titleText}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {currentLang === 'om'
                ? 'Wayitii dabalataa, gumii fi boonasii galmeessi; yeroo kaffalamu ofumaan gara Kuusaa Faayinaansii seena.'
                : 'Track extra periods, exam tutorials, and merit allowances; Paid entries automatically sync to Finance Ledger.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-4">
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="text-[11px] font-bold uppercase text-amber-800">Pending Review</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0f1e36] mt-0.5">
              {totals.pending.toLocaleString()} <span className="text-xs font-sans">ETB</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
            <div className="text-[11px] font-bold uppercase text-sky-800">Approved (Unpaid)</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0f1e36] mt-0.5">
              {totals.approved.toLocaleString()} <span className="text-xs font-sans">ETB</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-[11px] font-bold uppercase text-emerald-800">Paid &amp; Synced</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
              {totals.paid.toLocaleString()} <span className="text-xs font-sans">ETB</span>
            </div>
          </div>
        </div>
      </div>

      {/* Add Overtime / Bonus Claim Form */}
      <form
        onSubmit={handleAddEntry}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#0f1e36] flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>
              {currentLang === 'om' ? 'Galmee Overtime / Boonasii Haaraa' : 'Submit Overtime / Allowance Claim'}
            </span>
          </h4>
          <span className="text-xs font-mono font-bold tabular-nums text-[#0f1e36]">
            Total: {(Math.max(1, hoursOrSessions) * Math.max(0, rateEtb)).toLocaleString()} ETB
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {viewerRole === 'admin' && (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Teacher</label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Allowance Type</label>
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as TeacherOvertimeEntry['entryType'])}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
            >
              {(Object.keys(TYPE_LABELS) as TeacherOvertimeEntry['entryType'][]).map((k) => (
                <option key={k} value={k}>
                  {currentLang === 'om'
                    ? TYPE_LABELS[k].om
                    : currentLang === 'am'
                    ? TYPE_LABELS[k].am
                    : TYPE_LABELS[k].en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Hours / Sessions</label>
            <input
              type="number"
              min={1}
              max={200}
              value={hoursOrSessions}
              onChange={(e) => setHoursOrSessions(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Rate (ETB)</label>
            <input
              type="number"
              min={50}
              max={20000}
              value={rateEtb}
              onChange={(e) => setRateEtb(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Month</label>
            <input
              type="text"
              value={monthLabel}
              onChange={(e) => setMonthLabel(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              currentLang === 'om'
                ? 'Ibsa hojii dabalataa (fkn: Qophii Grade 8, Gumii STEM)...'
                : 'Describe sessions covered (e.g. Grade 8 Saturday prep, STEM Club)...'
            }
            className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
          />
          <button
            type="submit"
            className="px-5 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white text-xs font-bold rounded-lg transition cursor-pointer shrink-0"
          >
            {currentLang === 'om' ? 'Galmeessi' : 'Submit Claim'}
          </button>
        </div>
      </form>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#0f1e36]">
            {currentLang === 'om' ? 'Tarree Kaffaltii Overtime' : 'Overtime & Allowance Ledger'}
          </h4>
          <div className="flex gap-1.5">
            {(['all', 'pending', 'approved', 'paid'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#0f1e36] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Teacher &amp; Month</th>
                <th className="py-3 px-4">Type &amp; Details</th>
                <th className="py-3 px-4 text-right">Qty &times; Rate</th>
                <th className="py-3 px-4 text-right">Total (ETB)</th>
                <th className="py-3 px-4">Status</th>
                {viewerRole === 'admin' && <th className="py-3 px-4 text-right">Admin Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedEntries.map((row) => {
                const label =
                  currentLang === 'om'
                    ? TYPE_LABELS[row.entryType].om
                    : currentLang === 'am'
                    ? TYPE_LABELS[row.entryType].am
                    : TYPE_LABELS[row.entryType].en;
                return (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{row.teacherName}</div>
                      <div className="text-[11px] text-slate-500">{row.monthLabel} • {row.id}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0f1e36]">{label}</div>
                      <div className="text-[11px] text-slate-600">{row.notes}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.hoursOrSessions} &times; {row.rateEtb.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0f1e36]">
                      {row.totalEtb.toLocaleString()} ETB
                    </td>
                    <td className="py-3 px-4">
                      {row.status === 'pending' && (
                        <span className="font-bold text-amber-700">Pending</span>
                      )}
                      {row.status === 'approved' && (
                        <span className="font-bold text-sky-700">Approved</span>
                      )}
                      {row.status === 'paid' && (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Paid</span>
                        </span>
                      )}
                    </td>
                    {viewerRole === 'admin' && (
                      <td className="py-3 px-4 text-right">
                        {row.status === 'pending' && (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStatusChange(row.id, 'approved')}
                              className="px-2.5 py-1 rounded bg-[#0f1e36] hover:bg-[#1a3156] text-white text-[11px] font-bold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(row.id, 'paid')}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          </div>
                        )}
                        {row.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(row.id, 'paid')}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            <span>Pay &amp; Post Expense</span>
                          </button>
                        )}
                        {row.status === 'paid' && (
                          <span className="text-[11px] text-slate-400">In Finance Ledger</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
