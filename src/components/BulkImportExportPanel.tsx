import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  Upload,
  AlertTriangle,
  Users,
  Award,
  CreditCard,
  Loader2
} from 'lucide-react';
import { Language, SmartDigitalIdCard } from '../types';
import {
  bulkImportReportCardMarks,
  bulkImportUsersAndIdCards,
  getAllSyncedIdCards,
  getStoredBills,
  getStoredReportCards,
  getStoredUsers
} from '../data/mockData';
import { downloadBatchIdCardsA4Png } from './DigitalIDCard';
import { pickLang } from '../translations';

interface BulkImportExportPanelProps {
  currentLang: Language;
  onNotify?: (msg: string) => void;
  onDataImported?: () => void;
}

type ImportMode = 'students' | 'teachers' | 'marks';

const SAMPLE_TEMPLATES: Record<ImportMode, string> = {
  students: [
    'id,name,grade,phone,email,bloodType',
    '191,Chaltu Kebede Tola,Grade 7 - Section B,0911223344,chaltu.191@chilimo.edu.et,O+',
    '192,Bona Gemechu Bekele,Grade 8 - Section A,0912334455,bona.192@chilimo.edu.et,A+'
  ].join('\n'),
  teachers: [
    'id,name,role,department,phone,email,bloodType',
    '220,Aadde Bontu Ragasa,teacher,Afaan Oromoo & History,0913445566,bontu.220@chilimo.edu.et,B+',
    '221,Obbo Dawit Lemma,employee,ICT & Library Support,0914556677,dawit.221@chilimo.edu.et,O+'
  ].join('\n'),
  marks: [
    'studentId,studentName,gradeLevel,subjectCode,subjectName,teacherName,quiz,midterm,final',
    '151,Biqila Tolera Gemeda,Grade 7 - Section B,SCI-7,General Science & Environment,Barsiisaa Chala Worku,19,28,48',
    '152,Hawwi Tolessa Gudeta,Grade 8 - Section A,SCI-8,General Science & Environment,Barsiisaa Chala Worku,20,29,49'
  ].join('\n')
};

function parseCsvLines(raw: string): string[][] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const cells: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cells.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      cells.push(current.trim());
      return cells;
    });
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function triggerCsvDownload(fileName: string, headers: string[], rows: unknown[][]) {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(','))
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const BulkImportExportPanel: React.FC<BulkImportExportPanelProps> = ({
  currentLang,
  onNotify,
  onDataImported
}) => {
  const [activeSection, setActiveSection] = useState<'batch_id' | 'csv_import' | 'csv_export'>('batch_id');
  const [importMode, setImportMode] = useState<ImportMode>('students');
  const [csvText, setCsvText] = useState<string>(SAMPLE_TEMPLATES.students);
  const [importResult, setImportResult] = useState<string>('');

  // Batch A4 ID Sheet state
  const [allCards, setAllCards] = useState<SmartDigitalIdCard[]>(() => getAllSyncedIdCards());
  const [batchRoleFilter, setBatchRoleFilter] = useState<'all' | 'student' | 'teacher' | 'staff'>('all');
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>(() =>
    getAllSyncedIdCards().slice(0, 8).map((c) => c.holderId)
  );
  const [batchSideMode, setBatchSideMode] = useState<'front' | 'back' | 'both_pairs'>('front');
  const [exportingBatch, setExportingBatch] = useState(false);

  const filteredBatchCards = useMemo(
    () => allCards.filter((c) => batchRoleFilter === 'all' || c.cardType === batchRoleFilter),
    [allCards, batchRoleFilter]
  );

  const selectedCards = useMemo(
    () => allCards.filter((c) => selectedCardIds.includes(c.holderId)),
    [allCards, selectedCardIds]
  );

  const parsedCsv = useMemo(() => {
    const matrix = parseCsvLines(csvText);
    if (matrix.length <= 1) return { headers: matrix[0] || [], rows: [] as string[][] };
    return { headers: matrix[0], rows: matrix.slice(1) };
  }, [csvText]);

  const handleModeSwitch = (mode: ImportMode) => {
    setImportMode(mode);
    setCsvText(SAMPLE_TEMPLATES[mode]);
    setImportResult('');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        setImportResult('');
      }
    };
    reader.readAsText(file);
  };

  const handleCommitCsvImport = () => {
    if (parsedCsv.rows.length === 0) {
      setImportResult('No data rows detected below the CSV header.');
      return;
    }

    if (importMode === 'students' || importMode === 'teachers') {
      const mapped = parsedCsv.rows.map((cols) => {
        if (importMode === 'students') {
          return {
            id: cols[0] || '',
            name: cols[1] || '',
            role: 'student' as const,
            departmentOrGrade: cols[2] || 'Grade 7',
            phone: cols[3] || '0912305111',
            email: cols[4] || '',
            bloodType: cols[5] || 'O+'
          };
        }
        const rawRole = (cols[2] || 'teacher').toLowerCase();
        const role: 'teacher' | 'employee' = rawRole.includes('emp') || rawRole.includes('staff') ? 'employee' : 'teacher';
        return {
          id: cols[0] || '',
          name: cols[1] || '',
          role,
          departmentOrGrade: cols[3] || 'Faculty',
          phone: cols[4] || '0912305111',
          email: cols[5] || '',
          bloodType: cols[6] || 'O+'
        };
      });

      const validRows = mapped.filter((r) => r.id && r.name);
      const res = bulkImportUsersAndIdCards(validRows);
      setAllCards(getAllSyncedIdCards());
      const msg = `Imported ${validRows.length} records (${res.createdCount} created, ${res.updatedCount} updated) & synced Digital ID cards.`;
      setImportResult(msg);
      onNotify?.(msg);
      onDataImported?.();
      return;
    }

    const markRows = parsedCsv.rows
      .map((cols) => ({
        studentId: cols[0] || '',
        studentName: cols[1] || '',
        gradeLevel: cols[2] || 'Grade 7',
        subjectCode: cols[3] || 'SUB-101',
        subjectName: cols[4] || '',
        teacherName: cols[5] || 'Teacher',
        quizScore: Number(cols[6]) || 0,
        midtermScore: Number(cols[7]) || 0,
        finalScore: Number(cols[8]) || 0
      }))
      .filter((r) => r.studentId && r.subjectName);

    const res = bulkImportReportCardMarks(markRows);
    const msg = `Imported ${res.updatedEntriesCount} subject grade entries across ${res.updatedCardsCount} subject groups into Report Cards.`;
    setImportResult(msg);
    onNotify?.(msg);
    onDataImported?.();
  };

  const handleGenerateBatchSheet = async () => {
    if (selectedCards.length === 0) {
      onNotify?.('Please select at least one student or staff ID card first.');
      return;
    }
    setExportingBatch(true);
    try {
      const res = await downloadBatchIdCardsA4Png({
        cards: selectedCards,
        sideMode: batchSideMode
      });
      onNotify?.(
        `Downloaded ${res.sheetsExported} A4 print sheet PNG(s) containing ${res.cardsCount} ID card(s)!`
      );
    } finally {
      setExportingBatch(false);
    }
  };

  const usersCount = getStoredUsers().length;
  const reportCardsCount = getStoredReportCards().length;
  const billsCount = getStoredBills().length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0f1e36]">
              {pickLang(
                currentLang,
                'Batch A4 ID Sheet & Kuusaa CSV/Excel Import/Export',
                'Batch A4 ID Printing & CSV/Excel Bulk Import/Export',
                'የመታወቂያ A4 ህትመት እና CSV/Excel ማስገቢያ/ማውጫ'
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Print up to 8 ID cards per A4 PNG sheet, import student/teacher rosters & marks via CSV, or export school sheets for Excel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveSection('batch_id')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap ${
                activeSection === 'batch_id' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Batch A4 ID Sheet ({selectedCards.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('csv_import')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap ${
                activeSection === 'csv_import' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              CSV Bulk Import
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('csv_export')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap ${
                activeSection === 'csv_export' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Excel / CSV Exports
            </button>
          </div>
        </div>
      </div>

      {/* 1. BATCH A4 ID SHEET GENERATOR */}
      {activeSection === 'batch_id' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'student', 'teacher', 'staff'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setBatchRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer capitalize ${
                    batchRoleFilter === r
                      ? 'bg-[#0f1e36] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {r === 'all' ? `All (${allCards.length})` : r}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedCardIds(filteredBatchCards.map((c) => c.holderId))}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 cursor-pointer"
              >
                Select All Shown
              </button>
              <button
                type="button"
                onClick={() => setSelectedCardIds([])}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                Clear Selection
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={batchSideMode}
                onChange={(e) => setBatchSideMode(e.target.value as any)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              >
                <option value="front">A4 Sheet: Front Sides (8 / page)</option>
                <option value="back">A4 Sheet: Back &amp; QR Sides (8 / page)</option>
                <option value="both_pairs">A4 Sheet: Front + Back Pairs (4 / page)</option>
              </select>

              <button
                type="button"
                disabled={exportingBatch || selectedCards.length === 0}
                onClick={handleGenerateBatchSheet}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {exportingBatch ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>Download A4 Print Sheet PNG ({selectedCards.length})</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-amber-400" />
                <span>Print View</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredBatchCards.map((c) => {
              const checked = selectedCardIds.includes(c.holderId);
              return (
                <label
                  key={c.holderId}
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-center gap-3 ${
                    checked
                      ? 'bg-amber-50/70 border-amber-400'
                      : 'bg-slate-50 border-slate-200 hover:bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      setSelectedCardIds((prev) =>
                        e.target.checked
                          ? [...prev, c.holderId]
                          : prev.filter((id) => id !== c.holderId)
                      );
                    }}
                    className="w-4 h-4 accent-[#0f1e36]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs text-slate-900 truncate">{c.fullName}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                      ID: {c.holderId} · {c.cardType.toUpperCase()} · {c.gradeOrDept}
                    </div>
                  </div>
                  <CreditCard className={`w-4 h-4 shrink-0 ${checked ? 'text-amber-700' : 'text-slate-400'}`} />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. BULK CSV IMPORTER */}
      {activeSection === 'csv_import' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleModeSwitch('students')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  importMode === 'students' ? 'bg-[#0f1e36] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Import Students + IDs
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('teachers')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  importMode === 'teachers' ? 'bg-[#0f1e36] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Import Teachers &amp; Staff
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('marks')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  importMode === 'marks' ? 'bg-[#0f1e36] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Import Subject Marks (CSV)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const lines = parseCsvLines(SAMPLE_TEMPLATES[importMode]);
                  triggerCsvDownload(
                    `Chilimo-Template-${importMode}.csv`,
                    lines[0] || [],
                    lines.slice(1)
                  );
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Template CSV</span>
              </button>

              <label className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload .CSV File</span>
                <input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Paste or Edit CSV Data ({parsedCsv.rows.length} rows detected)
              </label>
              <textarea
                rows={8}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl font-mono text-[11px] text-slate-800 focus:outline-hidden focus:border-amber-500"
              />
              <button
                type="button"
                onClick={handleCommitCsvImport}
                className="w-full py-2.5 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-xl text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
                <span>Import {parsedCsv.rows.length} Row(s) Into System</span>
              </button>

              {importResult && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{importResult}</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              <div className="text-xs font-bold text-slate-700 mb-2">Parsed CSV Preview</div>
              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-72">
                {parsedCsv.rows.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                    <span>No rows parsed yet. Paste CSV lines or upload a .csv file.</span>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                        {parsedCsv.headers.map((h, i) => (
                          <th key={i} className="px-3 py-2 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-[11px]">
                      {parsedCsv.rows.slice(0, 12).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {parsedCsv.headers.map((_, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 text-slate-800 whitespace-nowrap">
                              {row[cIdx] || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. EXCEL / CSV DATA EXPORTS */}
      {activeSection === 'csv_export' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-[#0f1e36]">
                <Users className="w-4 h-4" />
              </div>
              <h4 className="font-bold text-sm text-[#0f1e36]">Students &amp; Staff Directory CSV</h4>
              <p className="text-xs text-slate-600">
                Export all {usersCount} registered users with IDs, roles, grades/departments, phones, and status.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const users = getStoredUsers();
                triggerCsvDownload(
                  `Chilimo-Users-Directory-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['ID', 'System ID', 'Full Name', 'Role', 'Grade / Dept', 'Phone', 'Email', 'Status', 'Date Created'],
                  users.map((u) => [
                    u.id,
                    u.systemId || '',
                    u.name,
                    u.role,
                    u.departmentOrGrade || '',
                    u.phone || '',
                    u.email,
                    u.status,
                    u.dateCreated
                  ])
                );
                onNotify?.('Users Directory exported to Excel/CSV.');
              }}
              className="w-full py-2 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Export Users CSV</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-[#0f1e36]">
                <Award className="w-4 h-4" />
              </div>
              <h4 className="font-bold text-sm text-[#0f1e36]">Report Card Grades Ledger CSV</h4>
              <p className="text-xs text-slate-600">
                Export all {reportCardsCount} student report cards with subject-level quiz, midterm, final, and rank data.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const cards = getStoredReportCards();
                const flatRows: unknown[][] = [];
                for (const c of cards) {
                  for (const s of c.subjects) {
                    flatRows.push([
                      c.studentId,
                      c.studentName,
                      c.gradeLevel,
                      c.semester,
                      s.code,
                      s.name,
                      s.quizScore,
                      s.midtermScore,
                      s.finalScore,
                      s.totalScore,
                      s.letterGrade,
                      c.averagePercentage,
                      c.classRank
                    ]);
                  }
                }
                triggerCsvDownload(
                  `Chilimo-Report-Cards-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Student ID', 'Student Name', 'Grade', 'Semester', 'Subject Code', 'Subject', 'Quiz', 'Midterm', 'Final', 'Total', 'Letter', 'Student Avg %', 'Class Rank'],
                  flatRows
                );
                onNotify?.('Report Card marks exported to Excel/CSV.');
              }}
              className="w-full py-2 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Export Report Marks CSV</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-[#0f1e36]">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <h4 className="font-bold text-sm text-[#0f1e36]">Tuition &amp; Bus Fee Ledger CSV</h4>
              <p className="text-xs text-slate-600">
                Export all {billsCount} student invoices with payment status, gateway references, and amounts in ETB.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const bills = getStoredBills();
                triggerCsvDownload(
                  `Chilimo-Fee-Bills-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Bill ID', 'Student ID', 'Student Name', 'Grade', 'Title', 'Category', 'Amount ETB', 'Status', 'Due Date', 'Paid Via', 'Reference'],
                  bills.map((b) => [
                    b.id,
                    b.studentId,
                    b.studentName,
                    b.grade,
                    b.billTitle,
                    b.category,
                    b.amount,
                    b.status,
                    b.dueDate,
                    b.paidVia || '',
                    b.paymentRef || ''
                  ])
                );
                onNotify?.('School fee ledger exported to Excel/CSV.');
              }}
              className="w-full py-2 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Export Fee Bills CSV</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
