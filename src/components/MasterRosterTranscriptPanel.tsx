import React, { useMemo, useState } from 'react';
import {
  Award,
  Download,
  FileText,
  Printer,
  Search,
  ShieldCheck,
  Users
} from 'lucide-react';
import { Language, OfficialStudentReportCard } from '../types';
import { CHILIMO_INFO, getStoredReportCards } from '../data/mockData';
import { pickLang } from '../translations';

interface MasterRosterTranscriptPanelProps {
  currentLang: Language;
  onNotify?: (msg: string) => void;
}

const GRADE_OPTIONS = [
  'ALL',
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

export const MasterRosterTranscriptPanel: React.FC<MasterRosterTranscriptPanelProps> = ({
  currentLang,
  onNotify
}) => {
  const [subView, setSubView] = useState<'roster' | 'transcript'>('roster');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [semesterFilter, setSemesterFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const reportCards = useMemo(() => getStoredReportCards(), []);
  const [selectedCardId, setSelectedCardId] = useState<string>(
    () => getStoredReportCards()[0]?.id || ''
  );
  const [destinationSchool, setDestinationSchool] = useState<string>('Burayu Secondary & Preparatory School');
  const [transferReason, setTransferReason] = useState<string>('Completed academic promotion / Family relocation');
  const [transferCertNo, setTransferCertNo] = useState<string>('CHA-TC-2026-0418');

  const rankedRoster = useMemo(() => {
    const filtered = reportCards.filter((card) => {
      const matchesGrade =
        gradeFilter === 'ALL' ||
        card.gradeLevel.toLowerCase().includes(gradeFilter.toLowerCase());
      const matchesSem = semesterFilter === 'ALL' || card.semester === semesterFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        card.studentName.toLowerCase().includes(q) ||
        card.studentId.toLowerCase().includes(q) ||
        card.gradeLevel.toLowerCase().includes(q);
      return matchesGrade && matchesSem && matchesQuery;
    });

    return [...filtered]
      .sort((a, b) => b.averagePercentage - a.averagePercentage)
      .map((card, index) => ({
        ...card,
        computedRank: index + 1,
        decision:
          card.averagePercentage >= 75
            ? 'Promoted (Honors)'
            : card.averagePercentage >= 50
            ? 'Promoted'
            : 'Conditional / Repeat'
      }));
  }, [reportCards, gradeFilter, semesterFilter, searchQuery]);

  const activeTranscriptCard: OfficialStudentReportCard | undefined =
    reportCards.find((c) => c.id === selectedCardId) || rankedRoster[0] || reportCards[0];

  const stats = useMemo(() => {
    if (rankedRoster.length === 0) {
      return { count: 0, classAvg: 0, topAvg: 0, passRate: 0 };
    }
    const avgSum = rankedRoster.reduce((acc, c) => acc + c.averagePercentage, 0);
    const passed = rankedRoster.filter((c) => c.averagePercentage >= 50).length;
    return {
      count: rankedRoster.length,
      classAvg: Number((avgSum / rankedRoster.length).toFixed(1)),
      topAvg: rankedRoster[0].averagePercentage,
      passRate: Math.round((passed / rankedRoster.length) * 100)
    };
  }, [rankedRoster]);

  const handleExportRosterCsv = () => {
    const headers = [
      'Rank',
      'Student ID',
      'Student Name',
      'Grade Level',
      'Semester',
      'Subjects Count',
      'Total Score',
      'Max Possible',
      'Average %',
      'Conduct',
      'Attendance',
      'Decision'
    ];
    const rows = rankedRoster.map((r) => [
      r.computedRank,
      r.studentId,
      r.studentName,
      r.gradeLevel,
      r.semester,
      r.subjects.length,
      r.totalScore,
      r.maxPossibleScore,
      r.averagePercentage,
      r.conductGrade,
      `${r.attendancePresentDays}/${r.attendanceTotalDays}`,
      r.decision
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Chilimo-Master-Roster-${gradeFilter.replace(/\s+/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.('Master Class Roster CSV downloaded.');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0f1e36]">
            {pickLang(
              currentLang,
              'Roostara Barattootaa & Tiraanskiriipitii Jijjiirraa (Master Roster & Transcript)',
              'Master Class Roster & Official Transfer Transcript',
              'የክፍል ዋና ሮስተር እና የዝውውር ትራንስክሪፕት'
            )}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Ranked Oromia/Burayu Ministry class roster sheet, pass/promote analytics, and printable Student Transfer Transcript.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setSubView('roster')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                subView === 'roster' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Master Roster ({rankedRoster.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('transcript')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                subView === 'transcript' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Transfer Transcript
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            <span>Print Official Sheet</span>
          </button>
        </div>
      </div>

      {subView === 'roster' && (
        <div className="space-y-5">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Roster Count</span>
              <strong className="text-2xl font-mono tabular-nums text-[#0f1e36]">{stats.count}</strong>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Class Mean Average</span>
              <strong className="text-2xl font-mono tabular-nums text-amber-700">{stats.classAvg}%</strong>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Top Score Average</span>
              <strong className="text-2xl font-mono tabular-nums text-emerald-700">{stats.topAvg}%</strong>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Pass / Promotion Rate</span>
              <strong className="text-2xl font-mono tabular-nums text-blue-700">{stats.passRate}%</strong>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search student or ID..."
                    className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>{g === 'ALL' ? 'All Grades' : g}</option>
                  ))}
                </select>
                <select
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                >
                  <option value="ALL">All Semesters</option>
                  <option value="Semester 1">Semester 1</option>
                  <option value="Semester 2">Semester 2</option>
                  <option value="Annual Cumulative">Annual Cumulative</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleExportRosterCsv}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Master Roster CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                    <th className="py-3 px-3">Rank</th>
                    <th className="py-3 px-3">Student ID</th>
                    <th className="py-3 px-3">Full Name</th>
                    <th className="py-3 px-3">Grade</th>
                    <th className="py-3 px-3 text-right">Subjects</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-3 text-right">Average %</th>
                    <th className="py-3 px-3">Conduct</th>
                    <th className="py-3 px-3">Decision</th>
                    <th className="py-3 px-3 text-right print:hidden">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {rankedRoster.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono font-black text-[#0f1e36]">#{row.computedRank}</td>
                      <td className="py-3 px-3 font-mono text-slate-600">{row.studentId}</td>
                      <td className="py-3 px-3 font-bold text-slate-900">{row.studentName}</td>
                      <td className="py-3 px-3 text-slate-600">{row.gradeLevel}</td>
                      <td className="py-3 px-3 text-right font-mono">{row.subjects.length}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold">
                        {row.totalScore}/{row.maxPossibleScore}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-amber-800">
                        {row.averagePercentage}%
                      </td>
                      <td className="py-3 px-3 text-slate-700">{row.conductGrade}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`font-bold text-[11px] ${
                            row.averagePercentage >= 50 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {row.decision}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right print:hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCardId(row.id);
                            setSubView('transcript');
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-[#0f1e36] hover:text-white text-slate-800 rounded text-[11px] font-bold cursor-pointer transition"
                        >
                          Transcript
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rankedRoster.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-slate-500">
                        <Users className="w-6 h-6 mx-auto text-slate-300 mb-2" />
                        No roster entries match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subView === 'transcript' && activeTranscriptCard && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs print:hidden">
            <h4 className="font-serif font-bold text-base text-[#0f1e36] pb-2 border-b border-slate-100">
              Transcript &amp; Transfer Details
            </h4>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Student Record</label>
              <select
                value={activeTranscriptCard.id}
                onChange={(e) => setSelectedCardId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
              >
                {reportCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.studentName} ({c.gradeLevel} · {c.averagePercentage}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Transfer Certificate No.</label>
              <input
                type="text"
                value={transferCertNo}
                onChange={(e) => setTransferCertNo(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Destination School / Authority</label>
              <input
                type="text"
                value={destinationSchool}
                onChange={(e) => setDestinationSchool(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Reason for Issuance</label>
              <input
                type="text"
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border-2 border-[#0f1e36] p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-[#0f1e36]">
              <div className="flex items-center gap-3">
                <img src={CHILIMO_INFO.logoUrl} alt="Chilimo Crest" className="w-14 h-14 object-contain" />
                <div>
                  <h4 className="font-serif text-xl font-black text-[#0f1e36] uppercase">
                    {CHILIMO_INFO.name} · BURAYU
                  </h4>
                  <p className="text-xs text-slate-600 font-semibold">
                    Oromia Regional Education Bureau · Official Academic Transcript &amp; Transfer Certificate
                  </p>
                </div>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="font-bold text-[#0f1e36]">Ref: {transferCertNo}</div>
                <div className="text-slate-500">Issued: {new Date().toISOString().slice(0, 10)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block">Student Name</span>
                <strong className="text-[#0f1e36]">{activeTranscriptCard.studentName}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Student ID</span>
                <strong className="font-mono text-[#0f1e36]">{activeTranscriptCard.studentId}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Grade &amp; Year</span>
                <strong className="text-[#0f1e36]">
                  {activeTranscriptCard.gradeLevel} ({activeTranscriptCard.academicYear})
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Conduct &amp; Attendance</span>
                <strong className="text-emerald-800">
                  {activeTranscriptCard.conductGrade} · {activeTranscriptCard.attendancePresentDays}/{activeTranscriptCard.attendanceTotalDays}d
                </strong>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0f1e36] text-white text-[11px]">
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3 text-right">Quiz (20)</th>
                  <th className="py-2.5 px-3 text-right">Midterm (30)</th>
                  <th className="py-2.5 px-3 text-right">Final (50)</th>
                  <th className="py-2.5 px-3 text-right">Total (100)</th>
                  <th className="py-2.5 px-3 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {activeTranscriptCard.subjects.map((sub) => (
                  <tr key={sub.code}>
                    <td className="py-2 px-3 text-slate-500">{sub.code}</td>
                    <td className="py-2 px-3 font-sans font-semibold text-slate-900">{sub.name}</td>
                    <td className="py-2 px-3 text-right">{sub.quizScore}</td>
                    <td className="py-2 px-3 text-right">{sub.midtermScore}</td>
                    <td className="py-2 px-3 text-right">{sub.finalScore}</td>
                    <td className="py-2 px-3 text-right font-bold text-[#0f1e36]">{sub.totalScore}</td>
                    <td className="py-2 px-3 text-right font-black text-amber-800">{sub.letterGrade}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex flex-wrap justify-between items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs">
              <div>
                <span className="text-slate-600">Destination School: </span>
                <strong className="text-[#0f1e36]">{destinationSchool}</strong>
                <div className="text-slate-500 mt-0.5">Reason: {transferReason}</div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-slate-600">Cumulative Average</div>
                <div className="text-lg font-black text-[#0f1e36]">
                  {activeTranscriptCard.averagePercentage}% · Rank #{activeTranscriptCard.classRank}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap justify-between items-end gap-4 text-xs">
              <div>
                <div className="font-serif font-bold text-[#0f1e36]">Director Geda Dadi</div>
                <div className="text-slate-500">Chilimo Academy · Burayu, Oromia</div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>Officially Cleared &amp; Verified</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
