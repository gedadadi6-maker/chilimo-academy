import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Plus,
  Printer,
  Send,
  Sparkles,
  Upload,
  X
} from 'lucide-react';
import { Language, OmrExamSession, OmrOption } from '../types';
import {
  createOmrExamSession,
  getStoredOmrSessions,
  getStoredSubjects,
  getStoredUsers,
  gradeOmrSheetForSession,
  pushOmrSessionToReportCards
} from '../data/mockData';
import { pickLang } from '../translations';

interface SmartOmrScannerPanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'teacher' | 'student';
  actorId: string;
  actorName: string;
  onNotify?: (msg: string) => void;
}

const OPTIONS: OmrOption[] = ['A', 'B', 'C', 'D'];

export const SmartOmrScannerPanel: React.FC<SmartOmrScannerPanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  onNotify
}) => {
  const [sessions, setSessions] = useState<OmrExamSession[]>(() => getStoredOmrSessions());
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    () => getStoredOmrSessions()[0]?.id || ''
  );

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || sessions[0],
    [sessions, selectedSessionId]
  );

  const students = useMemo(
    () => getStoredUsers().filter((u) => u.role === 'student'),
    []
  );
  const subjects = useMemo(() => getStoredSubjects(), []);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    viewerRole === 'student' ? actorId : students[0]?.id || '151'
  );

  const [bubbleAnswers, setBubbleAnswers] = useState<OmrOption[]>(() =>
    Array.from({ length: activeSession?.answerKey.length || 10 }, () => 'A' as OmrOption)
  );

  const [showCreateKey, setShowCreateKey] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState(subjects[0]?.code || 'SCI-7');
  const [newGrade, setNewGrade] = useState('Grade 7');
  const [newBucket, setNewBucket] = useState<'quiz' | 'midterm'>('quiz');
  const [newQuestionCount, setNewQuestionCount] = useState<10 | 20>(10);
  const [newKeyAnswers, setNewKeyAnswers] = useState<OmrOption[]>(
    Array.from({ length: 10 }, (_, idx) => OPTIONS[idx % 4])
  );

  const [showBatchCsv, setShowBatchCsv] = useState(false);
  const [csvText, setCsvText] = useState(
    '151,B,A,C,D,B,A,D,C,B,A\n152,B,A,C,D,B,A,A,C,B,A\n155,B,C,C,D,B,B,A,C,D,A'
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showBlankOmrPrint, setShowBlankOmrPrint] = useState<boolean>(false);

  const handleSelectSession = (id: string) => {
    setSelectedSessionId(id);
    const next = sessions.find((s) => s.id === id);
    if (next) {
      setBubbleAnswers(Array.from({ length: next.answerKey.length }, () => 'A' as OmrOption));
    }
    setStatusMessage(null);
  };

  const handleSelectStudent = (stuId: string) => {
    setSelectedStudentId(stuId);
    if (!activeSession) return;
    const existing = activeSession.sheets.find((sh) => sh.studentId === stuId);
    if (existing) {
      setBubbleAnswers([...existing.answers]);
    } else {
      setBubbleAnswers(
        Array.from({ length: activeSession.answerKey.length }, () => 'A' as OmrOption)
      );
    }
  };

  const handleToggleQuestionCount = (count: 10 | 20) => {
    setNewQuestionCount(count);
    setNewKeyAnswers((prev) =>
      Array.from({ length: count }, (_, idx) => prev[idx] || OPTIONS[idx % 4])
    );
  };

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    const subj = subjects.find((s) => s.code === newSubjectCode);
    const title =
      newTitle.trim() ||
      `${subj?.name || newSubjectCode} ${newQuestionCount}-Q OMR (${newGrade})`;
    const updated = createOmrExamSession({
      title,
      subjectName: subj?.name || 'General Science & Environment',
      subjectCode: subj?.code || newSubjectCode,
      gradeLevel: newGrade,
      assessmentBucket: newBucket,
      answerKey: newKeyAnswers.slice(0, newQuestionCount),
      createdBy: actorName
    });
    setSessions(updated);
    setSelectedSessionId(updated[0].id);
    setBubbleAnswers(Array.from({ length: newQuestionCount }, () => 'A' as OmrOption));
    setShowCreateKey(false);
    setNewTitle('');
    const msg = pickLang(
      currentLang,
      `Furtuu deebii OMR haaraan "${title}" qophaa'eera.`,
      `Created new OMR Answer Key "${title}".`,
      `አዲስ የOMR መልስ ቁልፍ "${title}" ተፈጥሯል።`
    );
    setStatusMessage(msg);
    onNotify?.(msg);
  };

  const liveMatchPreview = useMemo(() => {
    if (!activeSession) return { correct: 0, total: 0, pct: 0, scaled: 0 };
    const total = activeSession.answerKey.length;
    let correct = 0;
    for (let i = 0; i < total; i++) {
      if (bubbleAnswers[i] === activeSession.answerKey[i]) {
        correct++;
      }
    }
    const pct = total > 0 ? Math.round((correct / total) * 1000) / 10 : 0;
    const scaled =
      total > 0
        ? Math.round((correct / total) * activeSession.maxScaleScore * 10) / 10
        : 0;
    return { correct, total, pct, scaled };
  }, [activeSession, bubbleAnswers]);

  const handleGradeSingleSheet = () => {
    if (!activeSession) return;
    const stu = students.find((s) => s.id === selectedStudentId);
    const studentName = stu?.name || actorName;
    const gradeLevel = stu?.departmentOrGrade || activeSession.gradeLevel;
    const updated = gradeOmrSheetForSession(
      activeSession.id,
      selectedStudentId,
      studentName,
      gradeLevel,
      bubbleAnswers
    );
    setSessions(updated);
    const msg = pickLang(
      currentLang,
      `Waraqaan OMR ${studentName} (${liveMatchPreview.scaled}/${activeSession.maxScaleScore}) qabameera.`,
      `Graded OMR sheet for ${studentName}: ${liveMatchPreview.scaled}/${activeSession.maxScaleScore} (${liveMatchPreview.pct}%).`,
      `የ${studentName} OMR ወረቀት ታርሟል: ${liveMatchPreview.scaled}/${activeSession.maxScaleScore} (${liveMatchPreview.pct}%)።`
    );
    setStatusMessage(msg);
    onNotify?.(msg);
  };

  const handleBatchCsvGrade = () => {
    if (!activeSession) return;
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    let updated = sessions;
    let count = 0;

    for (const line of lines) {
      const cols = line.split(',').map((c) => c.trim().toUpperCase());
      if (cols.length < 2) continue;
      const stuIdRaw = cols[0];
      const stu = students.find((s) => s.id.toUpperCase() === stuIdRaw);
      const ans = cols
        .slice(1, 1 + activeSession.answerKey.length)
        .map((c): OmrOption => (['A', 'B', 'C', 'D'].includes(c) ? (c as OmrOption) : 'A'));
      while (ans.length < activeSession.answerKey.length) ans.push('A');

      updated = gradeOmrSheetForSession(
        activeSession.id,
        stu?.id || stuIdRaw,
        stu?.name || `Student #${stuIdRaw}`,
        stu?.departmentOrGrade || activeSession.gradeLevel,
        ans
      );
      count++;
    }
    setSessions(updated);
    setShowBatchCsv(false);
    const msg = pickLang(
      currentLang,
      `Waraqaawwan OMR barattoota ${count} yeroo tokkoon sirreeffamaniiru.`,
      `Batch-graded ${count} student OMR sheets from CSV.`,
      `${count} የOMR ወረቀቶች በአንድ ጊዜ ታርመዋል።`
    );
    setStatusMessage(msg);
    onNotify?.(msg);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handlePushToReportCards = () => {
    if (!activeSession) return;
    const res = pushOmrSessionToReportCards(activeSession.id, actorName);
    setSessions(res.sessions);
    const msg = pickLang(
      currentLang,
      `Qabxiin barattoota ${res.updatedCount} gara Kaardii Semisteeraatti ergameera.`,
      `Synced ${res.updatedCount} OMR scores directly to Official Report Cards.`,
      `የ${res.updatedCount} ተማሪዎች ውጤት ወደ ኦፊሴላዊ ሪፖርት ካርድ ተልኳል።`
    );
    setStatusMessage(msg);
    onNotify?.(msg);
  };

  const itemAnalysis = useMemo(() => {
    if (!activeSession || activeSession.sheets.length === 0) return [];
    return activeSession.answerKey.map((correctOpt, idx) => {
      const correctHits = activeSession.sheets.filter(
        (sh) => sh.answers[idx] === correctOpt
      ).length;
      const accuracy = Math.round((correctHits / activeSession.sheets.length) * 100);
      return {
        qNum: idx + 1,
        correctOpt,
        correctHits,
        totalSheets: activeSession.sheets.length,
        accuracy
      };
    });
  }, [activeSession]);

  const classAveragePct = useMemo(() => {
    if (!activeSession || activeSession.sheets.length === 0) return 0;
    const sum = activeSession.sheets.reduce((acc, s) => acc + s.percentage, 0);
    return Math.round((sum / activeSession.sheets.length) * 10) / 10;
  }, [activeSession]);

  const handlePrintBlankSheet = () => {
    if (!activeSession) return;
    setShowBlankOmrPrint(true);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {pickLang(
              currentLang,
              'Qorannoo Qormaataa Dijitaalaa · Item Analytics · Report Card Sync',
              'Optical Bubble Sheet Assessment · Item Analysis · Report Card Sync',
              'ዲጂታል OMR ፈተና ማረሚያ · የጥያቄ ትንተና · ሪፖርት ካርድ ማመሳሰል'
            )}
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            {pickLang(
              currentLang,
              'Digital OMR Bubble-Sheet Scanner & Auto-Grader',
              'Digital OMR Bubble-Sheet Scanner & Auto-Grader',
              'ዲጂታል OMR የፈተና ማረሚያ ስርዓት'
            )}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSession && (
            <button
              type="button"
              onClick={handlePrintBlankSheet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              {pickLang(currentLang, 'Waraqaa OMR Maxxansi', 'Print Blank OMR', 'ባዶ OMR አትም')}
            </button>
          )}
          {viewerRole !== 'student' && (
            <>
              <button
                type="button"
                onClick={() => setShowBatchCsv((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {pickLang(currentLang, 'Batch CSV Dubbisi', 'Batch CSV Grade', 'CSV በጅምላ አርም')}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateKey((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {pickLang(currentLang, 'Furtuu Haaraa Uumi', 'New Answer Key', 'አዲስ መልስ ቁልፍ')}
              </button>
            </>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-sm">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {statusMessage}
          </span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0"
          >
            {pickLang(currentLang, 'Cufi', 'Dismiss', 'ዝጋ')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-5">
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            {pickLang(
              currentLang,
              'Qormaata OMR Filadhu',
              'Select Exam Answer Key Session',
              'የOMR ፈተና ክፍለ-ጊዜ ይምረጡ'
            )}
          </label>
          <select
            value={activeSession?.id || ''}
            onChange={(e) => handleSelectSession(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} · {s.gradeLevel} ({s.answerKey.length}Q / {s.maxScaleScore} pts)
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-7 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="text-xs text-slate-500">
              {pickLang(currentLang, 'Waraqaa Sirreeffame', 'Graded Sheets', 'የታረሙ ወረቀቶች')}
            </div>
            <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {activeSession?.sheets.length || 0}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="text-xs text-slate-500">
              {pickLang(currentLang, 'Giddugaleessa Kutaa', 'Class Average', 'የክፍል አማካይ')}
            </div>
            <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {classAveragePct}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="text-xs text-slate-500">
              {pickLang(currentLang, 'Report Card Sync', 'Report Card Sync', 'ሪፖርት ካርድ')}
            </div>
            <div className="text-sm font-semibold mt-1 tabular-nums">
              {activeSession?.pushedToReportCards ? (
                <span className="text-emerald-700">Synced</span>
              ) : (
                <span className="text-amber-700">Pending Push</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {showCreateKey && viewerRole !== 'student' && (
        <form
          onSubmit={handleCreateSession}
          className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              {pickLang(
                currentLang,
                'Furtuu Deebii Qormaataa Haaraa Qindeessi',
                'Configure New OMR Answer Key',
                'አዲስ የOMR መልስ ቁልፍ ያዘጋጁ'
              )}
            </h3>
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {([10, 20] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => handleToggleQuestionCount(cnt)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    newQuestionCount === cnt
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cnt} Questions
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Exam Title (e.g. Biology Unit 4 Quiz)"
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            />
            <select
              value={newSubjectCode}
              onChange={(e) => setNewSubjectCode(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            >
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.code}>
                  {sub.code} · {sub.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                className="w-1/2 px-2.5 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <select
                value={newBucket}
                onChange={(e) => setNewBucket(e.target.value as 'quiz' | 'midterm')}
                className="w-1/2 px-2.5 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="quiz">Quiz (20)</option>
                <option value="midterm">Midterm (30)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {newKeyAnswers.slice(0, newQuestionCount).map((ans, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              >
                <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                  Q{idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  {OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setNewKeyAnswers((prev) =>
                          prev.map((v, i) => (i === idx ? opt : v))
                        )
                      }
                      className={`w-6 h-6 rounded-full text-[11px] font-bold transition-colors ${
                        ans === opt
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateKey(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              {pickLang(currentLang, 'Haqi', 'Cancel', 'ሰርዝ')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700"
            >
              {pickLang(currentLang, "Furtuu Olkaa'i", 'Save Answer Key', 'መልስ ቁልፍ አስቀምጥ')}
            </button>
          </div>
        </form>
      )}

      {showBatchCsv && viewerRole !== 'student' && activeSession && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {pickLang(
                  currentLang,
                  'CSV / Scanner Output Batch Grader',
                  'Batch OMR CSV Import & Auto-Grade',
                  'የCSV OMR መረጃ በጅምላ ማረሚያ'
                )}
              </h3>
              <p className="text-xs text-slate-600">
                Format: <span className="font-mono">StudentID,Q1,Q2,...,Q{activeSession.answerKey.length}</span>
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer hover:bg-slate-100">
              <Upload className="w-3.5 h-3.5" />
              Load .CSV File
              <input type="file" accept=".csv,.txt" onChange={handleCsvFileUpload} className="hidden" />
            </label>
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 font-mono text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBatchCsv(false)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleBatchCsvGrade}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-Grade All Rows
            </button>
          </div>
        </div>
      )}

      {activeSession && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-6 rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {viewerRole === 'student'
                    ? pickLang(
                        currentLang,
                        'Shaakala Bubble Sheet OMR',
                        'Self-Practice OMR Bubble Sheet',
                        'የOMR ልምምድ ወረቀት'
                      )
                    : pickLang(
                        currentLang,
                        'Kaardii Bubble Sheet Barataa Sirreessi',
                        'Optical Bubble Sheet Reader & Grader',
                        'የተማሪ OMR መልስ ወረቀት ማረሚያ'
                      )}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  {activeSession.subjectCode} · {activeSession.subjectName} · Max {activeSession.maxScaleScore} pts
                </p>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-xs text-slate-500">Live Score</div>
                <div className="text-lg font-bold text-amber-700">
                  {liveMatchPreview.scaled}/{activeSession.maxScaleScore}{' '}
                  <span className="text-xs font-medium text-slate-500">({liveMatchPreview.pct}%)</span>
                </div>
              </div>
            </div>

            {viewerRole !== 'student' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {pickLang(
                    currentLang,
                    'Barataa Filadhu',
                    'Student on Optical Sheet',
                    'ተማሪ ይምረጡ'
                  )}
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => handleSelectStudent(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  {students.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      #{stu.id} · {stu.name} ({stu.departmentOrGrade || 'Grade 7'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeSession.answerKey.map((correctKey, qIdx) => {
                const chosen = bubbleAnswers[qIdx] || 'A';
                const isCorrect = chosen === correctKey;
                return (
                  <div
                    key={qIdx}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-sm ${
                      viewerRole === 'student'
                        ? 'border-slate-200 bg-slate-50/50'
                        : isCorrect
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700 tabular-nums w-7">
                        Q{qIdx + 1}
                      </span>
                      {viewerRole !== 'student' && (
                        <span className="text-[11px] font-mono text-slate-500">
                          Key:{correctKey}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setBubbleAnswers((prev) =>
                              prev.map((v, i) => (i === qIdx ? opt : v))
                            )
                          }
                          className={`w-7 h-7 rounded-full text-xs font-bold border transition-colors ${
                            chosen === opt
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleGradeSingleSheet}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors"
            >
              <ClipboardCheck className="w-4 h-4" />
              {viewerRole === 'student'
                ? pickLang(
                    currentLang,
                    'Qabxii koo OMRn Madaali',
                    'Check & Record My Practice Score',
                    'የልምምድ ውጤቴን መዝግብ'
                  )
                : pickLang(
                    currentLang,
                    "Waraqaa Barataa Kanaa Sirreessi & Olkaa'i",
                    'Grade & Save Student OMR Sheet',
                    'የተማሪውን OMR ወረቀት አርመህ አስቀምጥ'
                  )}
            </button>
          </div>

          <div className="xl:col-span-6 space-y-5">
            <div className="rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-600" />
                  {pickLang(
                    currentLang,
                    'Xiinxala Gaaffilee (Question Accuracy Analytics)',
                    'Per-Question Item Accuracy Analytics',
                    'የየጥያቄው ትክክለኛነት ትንተና'
                  )}
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {activeSession.sheets.length} sheet(s)
                </span>
              </div>

              {itemAnalysis.length === 0 ? (
                <div className="text-xs text-slate-500 py-4 text-center">
                  Grade at least 1 sheet to view per-question miss rates.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {itemAnalysis.map((item) => {
                    const low = item.accuracy < 60;
                    return (
                      <div
                        key={item.qNum}
                        className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/50"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            Q{item.qNum} ({item.correctOpt})
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              low ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {item.accuracy}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden mt-1.5">
                          <div
                            className={`h-full rounded-full ${
                              low ? 'bg-rose-500' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${item.accuracy}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {itemAnalysis.some((i) => i.accuracy < 60) && (
                <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Reteach suggested on{' '}
                    <span className="font-semibold">
                      {itemAnalysis
                        .filter((i) => i.accuracy < 60)
                        .map((i) => `Q${i.qNum}`)
                        .join(', ')}
                    </span>{' '}
                    (below 60% class accuracy).
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  {pickLang(
                    currentLang,
                    'Galmee Qabxii OMR Kutaa',
                    'Graded OMR Sheet Ledger',
                    'የታረሙ OMR ውጤቶች ዝርዝር'
                  )}
                </h3>
                {viewerRole !== 'student' && (
                  <button
                    type="button"
                    disabled={activeSession.sheets.length === 0}
                    onClick={handlePushToReportCards}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {pickLang(
                      currentLang,
                      'Gara Kaardii Semisteeraatti Ergi',
                      'Push to Report Cards',
                      'ወደ ሪፖርት ካርድ ላክ'
                    )}
                  </button>
                )}
              </div>

              {activeSession.sheets.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No sheets graded in this session yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500 bg-white">
                        <th className="py-2.5 px-3 font-semibold">Student</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Hits</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Scaled</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeSession.sheets.map((sh) => (
                        <tr key={sh.studentId} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{sh.studentName}</div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              ID {sh.studentId} · {sh.gradedAt}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {sh.correctCount}/{sh.totalQuestions}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                            {sh.scaledScore}/{sh.maxScaleScore}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            <span
                              className={
                                sh.percentage >= 75
                                  ? 'text-emerald-700'
                                  : sh.percentage >= 50
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }
                            >
                              {sh.percentage}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-APP PRINTABLE BLANK OMR SHEET MODAL (IFRAME-SAFE) */}
      {showBlankOmrPrint && activeSession && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4 print:static print:bg-white print:p-0"
          onClick={() => setShowBlankOmrPrint(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl print:shadow-none print:border-0 print:max-h-none print:rounded-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0f1e36] text-white flex items-center justify-between gap-3 print:hidden">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Printer className="w-4 h-4 text-amber-400" />
                <span>
                  {pickLang(
                    currentLang,
                    'Ilaalcha Maxxansa Waraqaa OMR (Print Preview)',
                    'Printable Blank OMR Bubble Sheet Preview',
                    'የOMR መልስ ወረቀት ህትመት ቅድመ እይታ'
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBlankOmrPrint(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Close print preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5 text-slate-900">
              <div className="border-b-2 border-slate-900 pb-3 flex flex-wrap justify-between items-end gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Chilimo Academy Burayu · Digital Assessment Sheet
                  </div>
                  <h2 className="font-serif text-xl font-bold text-[#0f1e36] mt-0.5">
                    {activeSession.title}
                  </h2>
                </div>
                <div className="text-xs font-mono text-slate-600 tabular-nums">
                  Session: {activeSession.id} · {activeSession.subjectCode}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="border border-slate-300 rounded-lg px-3 py-2">
                  Student Name: ______________________
                </div>
                <div className="border border-slate-300 rounded-lg px-3 py-2">
                  Student ID: ______________
                </div>
                <div className="border border-slate-300 rounded-lg px-3 py-2">
                  Grade: <strong>{activeSession.gradeLevel}</strong>
                </div>
              </div>

              <p className="text-xs text-slate-600">
                Fill one bubble completely per question using blue/black pen or HB pencil.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 border-t border-slate-200 pt-4">
                {activeSession.answerKey.map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-2 px-3 border-b border-slate-200 text-xs"
                  >
                    <span className="font-mono font-bold text-slate-800 tabular-nums w-10">
                      Q{i + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      {OPTIONS.map((opt) => (
                        <span
                          key={opt}
                          className="inline-flex items-center justify-center w-6 h-6 rounded-full border-2 border-slate-800 text-[11px] font-bold text-slate-800"
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
