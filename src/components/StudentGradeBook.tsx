import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Plus,
  Save,
  Search,
  Send,
  Sliders,
  Trash2
} from 'lucide-react';
import {
  GradeBookItemColumn,
  GradeBookSubjectSheet,
  Language,
  SubjectItem,
  UserAccount
} from '../types';
import {
  commitTeacherSubjectGradesToReportCards,
  getStoredSubjects,
  getStoredTeacherGradebooks,
  getStoredUsers,
  saveTeacherGradebookSheet
} from '../data/mockData';
import { pickLang } from '../translations';

interface StudentGradeBookProps {
  currentLang: Language;
  teacher: UserAccount;
  onNotify?: (msg: string) => void;
}

function getLetterGrade(pct: number): string {
  if (pct >= 93) return 'A+';
  if (pct >= 88) return 'A';
  if (pct >= 84) return 'A-';
  if (pct >= 78) return 'B+';
  if (pct >= 72) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

function createDefaultSheetForSubject(
  subject: SubjectItem,
  teacherName: string,
  students: UserAccount[]
): GradeBookSubjectSheet {
  const initialScores: Record<string, Record<string, number>> = {};
  for (const stu of students) {
    initialScores[stu.id] = {
      'COL-HW1': 17,
      'COL-QZ1': 16,
      'COL-MID': 24,
      'COL-FIN': 42
    };
  }
  return {
    id: `GB-${subject.code}`,
    subjectCode: subject.code,
    subjectName: subject.name,
    gradeLevel: subject.gradeLevel,
    assignmentCategoryWeight: 35,
    examCategoryWeight: 65,
    columns: [
      { id: 'COL-HW1', title: 'Assignment 1', category: 'assignment', maxScore: 20, weight: 100, dateRecorded: '2026-11-24' },
      { id: 'COL-QZ1', title: 'Unit Quiz', category: 'exam', maxScore: 20, weight: 25, dateRecorded: '2026-11-24' },
      { id: 'COL-MID', title: 'Midterm Exam', category: 'exam', maxScore: 30, weight: 35, dateRecorded: '2026-11-24' },
      { id: 'COL-FIN', title: 'Final Exam', category: 'exam', maxScore: 50, weight: 40, dateRecorded: '2026-11-24' }
    ],
    scores: initialScores,
    updatedBy: teacherName,
    updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' ')
  };
}

export const StudentGradeBook: React.FC<StudentGradeBookProps> = ({
  currentLang,
  teacher,
  onNotify
}) => {
  const subjects = useMemo(() => getStoredSubjects(), []);
  const allStudents = useMemo(
    () => getStoredUsers().filter((u) => u.role === 'student'),
    []
  );

  const [sheets, setSheets] = useState<GradeBookSubjectSheet[]>(() =>
    getStoredTeacherGradebooks()
  );
  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string>(
    () => getStoredTeacherGradebooks()[0]?.subjectCode || subjects[0]?.code || 'SCI-7'
  );
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAddColumn, setShowAddColumn] = useState<boolean>(false);
  const [showWeightPanel, setShowWeightPanel] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  // Add column form state
  const [colTitle, setColTitle] = useState('');
  const [colCategory, setColCategory] = useState<'assignment' | 'exam'>('assignment');
  const [colMaxScore, setColMaxScore] = useState<number>(20);
  const [colWeight, setColWeight] = useState<number>(50);

  const activeSubject = useMemo(
    () =>
      subjects.find((s) => s.code === selectedSubjectCode) || {
        id: 'SUB-DEFAULT',
        code: selectedSubjectCode,
        name: 'General Science & Environment',
        gradeLevel: 'Grade 7',
        teacherName: teacher.name,
        teacherId: teacher.id,
        weeklyHours: 4
      },
    [subjects, selectedSubjectCode, teacher]
  );

  const activeSheet = useMemo<GradeBookSubjectSheet>(() => {
    const found = sheets.find((s) => s.subjectCode === selectedSubjectCode);
    if (found) return found;
    return createDefaultSheetForSubject(activeSubject, teacher.name, allStudents);
  }, [sheets, selectedSubjectCode, activeSubject, teacher.name, allStudents]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStudents.filter((stu) => {
      const matchesGrade =
        gradeFilter === 'ALL' ||
        (stu.departmentOrGrade || '').toLowerCase().includes(gradeFilter.toLowerCase());
      const matchesQuery =
        !q ||
        stu.name.toLowerCase().includes(q) ||
        stu.id.toLowerCase().includes(q);
      return matchesGrade && matchesQuery;
    });
  }, [allStudents, gradeFilter, searchQuery]);

  const updateSheetState = (nextSheet: GradeBookSubjectSheet, persistImmediately = false) => {
    setSheets((prev) => {
      const exists = prev.some((s) => s.id === nextSheet.id);
      return exists
        ? prev.map((s) => (s.id === nextSheet.id ? nextSheet : s))
        : [nextSheet, ...prev];
    });
    if (persistImmediately) {
      saveTeacherGradebookSheet(nextSheet);
    }
  };

  const handleScoreChange = (studentId: string, col: GradeBookItemColumn, rawVal: string) => {
    const parsed = rawVal === '' ? 0 : Number(rawVal);
    const clamped = Number.isNaN(parsed)
      ? 0
      : Math.min(col.maxScore, Math.max(0, Math.round(parsed * 10) / 10));
    const currentStuScores = activeSheet.scores[studentId] || {};
    const nextSheet: GradeBookSubjectSheet = {
      ...activeSheet,
      scores: {
        ...activeSheet.scores,
        [studentId]: {
          ...currentStuScores,
          [col.id]: clamped
        }
      },
      updatedBy: teacher.name
    };
    updateSheetState(nextSheet, true);
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!colTitle.trim()) return;
    const newCol: GradeBookItemColumn = {
      id: `COL-${Date.now().toString().slice(-5)}`,
      title: colTitle.trim(),
      category: colCategory,
      maxScore: Math.max(1, Number(colMaxScore) || 20),
      weight: Math.max(1, Number(colWeight) || 25),
      dateRecorded: new Date().toISOString().slice(0, 10)
    };
    const nextScores = { ...activeSheet.scores };
    for (const stu of allStudents) {
      const prevRow = nextScores[stu.id] || {};
      nextScores[stu.id] = {
        ...prevRow,
        [newCol.id]: Math.round(newCol.maxScore * 0.8)
      };
    }
    const nextSheet: GradeBookSubjectSheet = {
      ...activeSheet,
      columns: [...activeSheet.columns, newCol],
      scores: nextScores,
      updatedBy: teacher.name
    };
    updateSheetState(nextSheet, true);
    setColTitle('');
    setShowAddColumn(false);
    const msg = pickLang(
      currentLang,
      `Koolamni haaraan "${newCol.title}" GradeBooktti dabalameera.`,
      `Added ${newCol.category} column "${newCol.title}" (max ${newCol.maxScore}).`,
      `አዲስ የ${newCol.category} አምድ "${newCol.title}" ታክሏል።`
    );
    setToast(msg);
    onNotify?.(msg);
  };

  const handleDeleteColumn = (colId: string) => {
    if (activeSheet.columns.length <= 1) return;
    const nextColumns = activeSheet.columns.filter((c) => c.id !== colId);
    const nextSheet: GradeBookSubjectSheet = {
      ...activeSheet,
      columns: nextColumns,
      updatedBy: teacher.name
    };
    updateSheetState(nextSheet, true);
    setToast('Assessment column removed.');
  };

  const handleAssignmentWeightChange = (val: number) => {
    const assignW = Math.min(100, Math.max(0, Math.round(val)));
    const examW = 100 - assignW;
    const nextSheet: GradeBookSubjectSheet = {
      ...activeSheet,
      assignmentCategoryWeight: assignW,
      examCategoryWeight: examW,
      updatedBy: teacher.name
    };
    updateSheetState(nextSheet, true);
  };

  const handleColumnWeightChange = (colId: string, weightVal: number) => {
    const safeWeight = Math.max(1, Math.min(100, Number(weightVal) || 1));
    const nextSheet: GradeBookSubjectSheet = {
      ...activeSheet,
      columns: activeSheet.columns.map((c) =>
        c.id === colId ? { ...c, weight: safeWeight } : c
      ),
      updatedBy: teacher.name
    };
    updateSheetState(nextSheet, true);
  };

  // Weighted category calculation per student
  const computeStudentSummary = (studentId: string) => {
    const rowScores = activeSheet.scores[studentId] || {};
    const assignCols = activeSheet.columns.filter((c) => c.category === 'assignment');
    const examCols = activeSheet.columns.filter((c) => c.category === 'exam');

    const computeCategoryPct = (cols: GradeBookItemColumn[]) => {
      if (cols.length === 0) return null;
      let weightedSum = 0;
      let totalWeight = 0;
      for (const col of cols) {
        const raw = rowScores[col.id] ?? 0;
        const pct = col.maxScore > 0 ? (raw / col.maxScore) * 100 : 0;
        weightedSum += pct * col.weight;
        totalWeight += col.weight;
      }
      return totalWeight > 0 ? weightedSum / totalWeight : 0;
    };

    const assignPct = computeCategoryPct(assignCols);
    const examPct = computeCategoryPct(examCols);

    let overallWeighted = 0;
    if (assignPct !== null && examPct !== null) {
      overallWeighted =
        (assignPct * activeSheet.assignmentCategoryWeight +
          examPct * activeSheet.examCategoryWeight) /
        100;
    } else if (assignPct !== null) {
      overallWeighted = assignPct;
    } else if (examPct !== null) {
      overallWeighted = examPct;
    }

    const finalRounded = Math.round(overallWeighted * 10) / 10;
    return {
      assignPct: assignPct === null ? null : Math.round(assignPct * 10) / 10,
      examPct: examPct === null ? null : Math.round(examPct * 10) / 10,
      weightedAverage: finalRounded,
      letterGrade: getLetterGrade(finalRounded)
    };
  };

  const studentRows = useMemo(() => {
    return filteredStudents.map((stu) => ({
      student: stu,
      summary: computeStudentSummary(stu.id)
    }));
  }, [filteredStudents, activeSheet]);

  const classStats = useMemo(() => {
    const colAverages: Record<string, number> = {};
    for (const col of activeSheet.columns) {
      if (filteredStudents.length === 0) {
        colAverages[col.id] = 0;
        continue;
      }
      const sum = filteredStudents.reduce(
        (acc, stu) => acc + (activeSheet.scores[stu.id]?.[col.id] ?? 0),
        0
      );
      colAverages[col.id] = Math.round((sum / filteredStudents.length) * 10) / 10;
    }

    const overallAvg =
      studentRows.length > 0
        ? Math.round(
            (studentRows.reduce((acc, r) => acc + r.summary.weightedAverage, 0) /
              studentRows.length) *
              10
          ) / 10
        : 0;

    const topScore =
      studentRows.length > 0
        ? Math.max(...studentRows.map((r) => r.summary.weightedAverage))
        : 0;

    const passCount = studentRows.filter((r) => r.summary.weightedAverage >= 50).length;

    return { colAverages, overallAvg, topScore, passCount };
  }, [activeSheet, filteredStudents, studentRows]);

  const handleSaveGradeBook = () => {
    saveTeacherGradebookSheet({ ...activeSheet, updatedBy: teacher.name });
    const msg = pickLang(
      currentLang,
      `GradeBook "${activeSheet.subjectName}" guutummaatti olkaa'ameera.`,
      `Saved weighted GradeBook for ${activeSheet.subjectName}.`,
      `የ${activeSheet.subjectName} የውጤት መዝገብ ተቀምጧል።`
    );
    setToast(msg);
    onNotify?.(msg);
  };

  const handleSyncToReportCards = () => {
    saveTeacherGradebookSheet({ ...activeSheet, updatedBy: teacher.name });
    const entries = studentRows.map(({ student, summary }) => {
      const assignPct = summary.assignPct ?? summary.weightedAverage;
      const examPct = summary.examPct ?? summary.weightedAverage;
      return {
        studentId: student.id,
        studentName: student.name,
        quiz: Math.min(20, Math.round((assignPct / 100) * 20)),
        midterm: Math.min(30, Math.round((examPct / 100) * 30)),
        final: Math.min(50, Math.round((examPct / 100) * 50))
      };
    });
    const { updatedCount } = commitTeacherSubjectGradesToReportCards({
      subjectCode: activeSheet.subjectCode,
      subjectName: activeSheet.subjectName,
      teacherName: teacher.name,
      gradeLevel: gradeFilter === 'ALL' ? activeSheet.gradeLevel : gradeFilter,
      entries
    });
    const msg = pickLang(
      currentLang,
      `Qabxiin madaallii barattoota ${updatedCount} gara Kaardii Semisteeraatti ergameera.`,
      `Synced weighted averages for ${updatedCount} students to Official Report Cards.`,
      `የ${updatedCount} ተማሪዎች አማካይ ውጤት ወደ ኦፊሴላዊ ሪፖርት ካርድ ተልኳል።`
    );
    setToast(msg);
    onNotify?.(msg);
  };

  const handleExportCsv = () => {
    const headers = [
      'Student ID',
      'Student Name',
      'Grade',
      ...activeSheet.columns.map((c) => `${c.title} (${c.category}, /${c.maxScore})`),
      `Assignments (${activeSheet.assignmentCategoryWeight}%)`,
      `Exams (${activeSheet.examCategoryWeight}%)`,
      'Weighted Average (%)',
      'Letter Grade'
    ];
    const lines = [headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(',')];
    for (const { student, summary } of studentRows) {
      const cols = activeSheet.columns.map(
        (c) => activeSheet.scores[student.id]?.[c.id] ?? 0
      );
      lines.push(
        [
          `"${student.id}"`,
          `"${student.name.replace(/"/g, '""')}"`,
          `"${student.departmentOrGrade || activeSheet.gradeLevel}"`,
          ...cols,
          summary.assignPct ?? '',
          summary.examPct ?? '',
          summary.weightedAverage,
          `"${summary.letterGrade}"`
        ].join(',')
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gradebook-${activeSheet.subjectCode}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {pickLang(
              currentLang,
              `Gosa Barnootaa: ${activeSheet.subjectName} (${activeSheet.subjectCode}) · Hojii Manaa ${activeSheet.assignmentCategoryWeight}% · Qormaata ${activeSheet.examCategoryWeight}%`,
              `${activeSheet.subjectName} (${activeSheet.subjectCode}) · Assignments ${activeSheet.assignmentCategoryWeight}% · Exams ${activeSheet.examCategoryWeight}%`,
              `${activeSheet.subjectName} (${activeSheet.subjectCode}) · የቤት ስራ ${activeSheet.assignmentCategoryWeight}% · ፈተና ${activeSheet.examCategoryWeight}%`
            )}
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            {pickLang(
              currentLang,
              'Student GradeBook & Weighted Average Calculator',
              'Student GradeBook & Weighted Average Calculator',
              'የተማሪዎች የውጤት መዝገብ እና አማካይ ስሌት'
            )}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowWeightPanel((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{pickLang(currentLang, 'Ulfaatina Qabxii', 'Weights (%)', 'ክብደት (%)')}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddColumn((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {pickLang(
                currentLang,
                'Hojii / Qormaata Dabali',
                'Add Assignment / Exam',
                'የቤት ስራ / ፈተና ጨምር'
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleSaveGradeBook}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{pickLang(currentLang, "Olkaa'i", 'Save', 'አስቀምጥ')}</span>
          </button>
          <button
            type="button"
            onClick={handleSyncToReportCards}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {pickLang(currentLang, 'Gara Report Card Ergi', 'Sync Report Cards', 'ወደ ሪፖርት ካርድ ላክ')}
            </span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="hover:underline">
            Close
          </button>
        </div>
      )}

      {/* Controls Row & Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-3">
          <select
            value={selectedSubjectCode}
            onChange={(e) => setSelectedSubjectCode(e.target.value)}
            aria-label="Select subject"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white font-medium text-slate-900"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.code}>
                {sub.code} · {sub.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            aria-label="Filter grade"
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white font-medium text-slate-900"
          >
            <option value="ALL">All Grades</option>
            {['KG 1', 'KG 2', 'KG 3', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'].map(
              (g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              )
            )}
          </select>
        </div>

        <div className="lg:col-span-3 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={pickLang(
              currentLang,
              'Maqaa ykn ID barbaadi...',
              'Filter student name or ID...',
              'ተማሪ በስም ወይም መታወቂያ ፈልግ...'
            )}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
          />
        </div>

        <div className="lg:col-span-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <div className="text-[11px] text-slate-500">Class Mean</div>
            <div className="text-sm font-bold text-slate-900 tabular-nums">
              {classStats.overallAvg}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <div className="text-[11px] text-slate-500">Highest</div>
            <div className="text-sm font-bold text-emerald-700 tabular-nums">
              {classStats.topScore}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <div className="text-[11px] text-slate-500">Pass Rate</div>
            <div className="text-sm font-bold text-slate-900 tabular-nums">
              {studentRows.length > 0
                ? `${classStats.passCount}/${studentRows.length}`
                : '0/0'}
            </div>
          </div>
        </div>
      </div>

      {/* Category & Item Weight Configuration Panel */}
      {showWeightPanel && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Category &amp; Assessment Weight Formula (Total = 100%)
              </h3>
              <p className="text-xs text-slate-600">
                Adjust how Assignments vs. Exams contribute to the final weighted average.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
              <span>Assignments: {activeSheet.assignmentCategoryWeight}%</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={activeSheet.assignmentCategoryWeight}
                onChange={(e) => handleAssignmentWeightChange(Number(e.target.value))}
                className="w-36 accent-amber-600"
              />
              <span>Exams: {activeSheet.examCategoryWeight}%</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {activeSheet.columns.map((col) => (
              <div
                key={col.id}
                className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {col.title}
                  </span>
                  <span className="text-[11px] text-slate-500 capitalize shrink-0">
                    {col.category}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Item weight</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={col.weight}
                    onChange={(e) =>
                      handleColumnWeightChange(col.id, Number(e.target.value))
                    }
                    className="w-16 px-2 py-1 text-right font-mono tabular-nums rounded border border-slate-300 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Assignment / Exam Column Form */}
      {showAddColumn && (
        <form
          onSubmit={handleAddColumn}
          className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Assessment Title
            </label>
            <input
              type="text"
              required
              value={colTitle}
              onChange={(e) => setColTitle(e.target.value)}
              placeholder="e.g., Lab Report 2 or Unit 4 Exam"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <select
              value={colCategory}
              onChange={(e) => setColCategory(e.target.value as 'assignment' | 'exam')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="assignment">Assignment</option>
              <option value="exam">Exam / Quiz</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Max Points</label>
            <input
              type="number"
              min={1}
              max={200}
              value={colMaxScore}
              onChange={(e) => setColMaxScore(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white tabular-nums"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Weight</label>
            <input
              type="number"
              min={1}
              max={100}
              value={colWeight}
              onChange={(e) => setColWeight(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-300 bg-white tabular-nums"
            />
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <button
              type="submit"
              className="flex-1 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 whitespace-nowrap"
            >
              Add Column
            </button>
          </div>
        </form>
      )}

      {/* Spreadsheet Matrix */}
      <div className="rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <th className="py-3 px-3 font-semibold whitespace-nowrap">Student</th>
              {activeSheet.columns.map((col) => (
                <th key={col.id} className="py-3 px-2.5 font-semibold text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1">
                    <span>{col.title}</span>
                    {activeSheet.columns.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(col.id)}
                        title="Remove column"
                        className="text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="text-[10px] font-normal text-slate-500 tabular-nums mt-0.5">
                    {col.category === 'assignment' ? 'Assign' : 'Exam'} · Max {col.maxScore} · Wt {col.weight}
                  </div>
                </th>
              ))}
              <th className="py-3 px-2.5 font-semibold text-right whitespace-nowrap">
                Assign ({activeSheet.assignmentCategoryWeight}%)
              </th>
              <th className="py-3 px-2.5 font-semibold text-right whitespace-nowrap">
                Exams ({activeSheet.examCategoryWeight}%)
              </th>
              <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                Weighted Avg
              </th>
              <th className="py-3 px-3 font-semibold text-center whitespace-nowrap">Grade</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {studentRows.length === 0 ? (
              <tr>
                <td
                  colSpan={activeSheet.columns.length + 5}
                  className="py-8 text-center text-sm text-slate-500"
                >
                  No students match the selected grade or search filter.
                </td>
              </tr>
            ) : (
              studentRows.map(({ student, summary }) => (
                <tr key={student.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{student.name}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      ID {student.id} · {student.departmentOrGrade || activeSheet.gradeLevel}
                    </div>
                  </td>

                  {activeSheet.columns.map((col) => {
                    const val = activeSheet.scores[student.id]?.[col.id] ?? 0;
                    return (
                      <td key={col.id} className="py-2 px-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={col.maxScore}
                          step="0.5"
                          value={val}
                          onChange={(e) =>
                            handleScoreChange(student.id, col, e.target.value)
                          }
                          aria-label={`${student.name} ${col.title}`}
                          className="w-16 px-2 py-1 text-center font-mono tabular-nums text-xs sm:text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </td>
                    );
                  })}

                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                    {summary.assignPct === null ? '—' : `${summary.assignPct}%`}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                    {summary.examPct === null ? '—' : `${summary.examPct}%`}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                    {summary.weightedAverage}%
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${
                        summary.letterGrade.startsWith('A')
                          ? 'text-emerald-700'
                          : summary.letterGrade.startsWith('B')
                          ? 'text-sky-700'
                          : summary.letterGrade === 'C'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      <Award className="w-3.5 h-3.5" />
                      {summary.letterGrade}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {studentRows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-700">
                <td className="py-2.5 px-3 text-xs">Class Mean ({studentRows.length} students)</td>
                {activeSheet.columns.map((col) => (
                  <td key={col.id} className="py-2.5 px-2 text-center font-mono text-xs tabular-nums">
                    {classStats.colAverages[col.id] ?? 0} / {col.maxScore}
                  </td>
                ))}
                <td className="py-2.5 px-2.5 text-right font-mono text-xs text-slate-400">—</td>
                <td className="py-2.5 px-2.5 text-right font-mono text-xs text-slate-400">—</td>
                <td className="py-2.5 px-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900">
                  {classStats.overallAvg}%
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-xs font-bold">
                  {getLetterGrade(classStats.overallAvg)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
