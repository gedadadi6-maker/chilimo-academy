import React, { useState, useEffect, useMemo } from 'react';
import { Target, BookOpenCheck, CheckCircle2, TrendingUp, AlertTriangle } from 'lucide-react';
import { AcademicStudyActionPlan, Language } from '../types';
import {
  getStoredUsers,
  getStoredReportCards,
  getStoredAttendanceRecords,
  getStoredSubmissions,
  getStoredAcademicPlans,
  upsertAcademicActionPlan,
  acknowledgeAcademicActionPlan,
} from '../data/mockData';

interface AcademicAdvisorPanelProps {
  currentLang: Language;
  viewerRole: 'student' | 'parent' | 'teacher' | 'admin';
  actorName: string;
  defaultStudentId?: string;
  onNotify: (msg: string) => void;
}

interface SubjectDiagnostic {
  code: string;
  name: string;
  teacherName: string;
  quizScore: number;
  midtermScore: number;
  finalScore: number;
  totalScore: number;
  tier: 'strong' | 'on_track' | 'needs_focus';
  recommendationOm: string;
  recommendationEn: string;
  recommendationAm: string;
}

function buildDeterministicTip(subjectName: string, score: number) {
  const s = subjectName.toLowerCase();
  if (s.includes('math') || s.includes('herrega')) {
    return {
      om:
        score < 75
          ? 'Guyyaatti gaaffilee herregaa 5 step-by-step shaakali; dogoggora midterm irra deebi’i.'
          : 'Qormaata Olympiad & shaakala geometry dabalataa torbanitti al 2 hojjedhu.',
      en:
        score < 75
          ? 'Practice 5 step-by-step math problems daily and rework missed midterm steps.'
          : 'Tackle 2 weekly geometry & word-problem challenge sets to stay above 90%.',
      am:
        score < 75
          ? 'በቀን 5 የሂሳብ ጥያቄዎችን ደረጃ በደረጃ ይለማመዱ እና የፈተና ስህተቶችን ይከልሱ።'
          : 'ከ90% በላይ ለመቆየት በሳምንት 2 ጊዜ ተጨማሪ የጂኦሜትሪ ጥያቄዎችን ይስሩ።',
    };
  }
  if (s.includes('english') || s.includes('afaan') || s.includes('oromo')) {
    return {
      om:
        score < 75
          ? 'Guyyaatti daqiiqaa 15 sagalee ol kaastee dubbisi, jechoota haaraa 4 himaan barreessi.'
          : 'Barruu gabaabaa (paragraph) torbanitti 2 barreessuun seerluga cimsadhu.',
      en:
        score < 75
          ? 'Read aloud 15 minutes daily and write 4 new vocabulary sentences in your notebook.'
          : 'Draft 2 short analytical paragraphs weekly to strengthen grammar and expression.',
      am:
        score < 75
          ? 'በቀን ለ15 ደቂቃ ድምፅ ከፍ አድርገው ያንብቡ እና 4 አዳዲስ ቃላትን በዓረፍተ ነገር ይጻፉ።'
          : 'ሰዋስውን ለማጠናከር በሳምንት 2 አጫጭር አንቀጾችን ይጻፉ።',
    };
  }
  return {
    om:
      score < 75
        ? 'Yaadannoo daree guyyaa guyyaan daqiiqaa 20 irra deebi’i; yaalii laabii/kaartaa shaakali.'
        : 'Flashcard ijoo dubbisi & hiriyaa dareef yaada ijoo ibsuun qabxii kee eeggadhu.',
    en:
      score < 75
        ? 'Review class notes 20 minutes daily and summarize key diagrams from memory.'
        : 'Use active recall flashcards weekly and explain key concepts to a study partner.',
    am:
      score < 75
        ? 'የክፍል ማስታወሻዎችን በቀን ለ20 ደቂቃ ይከልሱ እና ዋና ዋና ስዕሎችን በማስታወስ ይሳሉ።'
        : 'በሳምንት አንድ ጊዜ ፍላሽ ካርዶችን በመጠቀም ዋና ዋና ነጥቦችን ይከልሱ።',
  };
}

export const AcademicAdvisorPanel: React.FC<AcademicAdvisorPanelProps> = ({
  currentLang,
  viewerRole,
  actorName,
  defaultStudentId = '151',
  onNotify,
}) => {
  const students = useMemo(() => getStoredUsers().filter((u) => u.role === 'student'), []);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(defaultStudentId);
  const [reportCards, setReportCards] = useState(getStoredReportCards);
  const [attendanceRecords, setAttendanceRecords] = useState(getStoredAttendanceRecords);
  const [submissions, setSubmissions] = useState(getStoredSubmissions);
  const [plans, setPlans] = useState<AcademicStudyActionPlan[]>(getStoredAcademicPlans);

  const [focusSubject, setFocusSubject] = useState<string>('');
  const [targetScore, setTargetScore] = useState<number>(90);

  useEffect(() => {
    const sync = () => {
      setReportCards(getStoredReportCards());
      setAttendanceRecords(getStoredAttendanceRecords());
      setSubmissions(getStoredSubmissions());
      setPlans(getStoredAcademicPlans());
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || students[0],
    [students, selectedStudentId]
  );

  const activeCard = useMemo(
    () =>
      reportCards.find((c) => c.studentId === (activeStudent?.id || selectedStudentId)) ||
      reportCards[0],
    [reportCards, activeStudent, selectedStudentId]
  );

  const diagnostics: SubjectDiagnostic[] = useMemo(() => {
    if (!activeCard) return [];
    return activeCard.subjects.map((sub) => {
      const tip = buildDeterministicTip(sub.name, sub.totalScore);
      const tier: SubjectDiagnostic['tier'] =
        sub.totalScore >= 85 ? 'strong' : sub.totalScore >= 75 ? 'on_track' : 'needs_focus';
      return {
        code: sub.code,
        name: sub.name,
        teacherName: sub.teacherName,
        quizScore: sub.quizScore,
        midtermScore: sub.midtermScore,
        finalScore: sub.finalScore,
        totalScore: sub.totalScore,
        tier,
        recommendationOm: tip.om,
        recommendationEn: tip.en,
        recommendationAm: tip.am,
      };
    });
  }, [activeCard]);

  const weakestSubject = useMemo(() => {
    if (diagnostics.length === 0) return null;
    return [...diagnostics].sort((a, b) => a.totalScore - b.totalScore)[0];
  }, [diagnostics]);

  useEffect(() => {
    if (weakestSubject) {
      setFocusSubject(weakestSubject.name);
      setTargetScore(Math.min(98, Math.max(85, weakestSubject.totalScore + 8)));
    }
  }, [weakestSubject?.name]);

  const attendanceRate = useMemo(() => {
    if (attendanceRecords.length === 0) return 100;
    const present = attendanceRecords.filter((a) => a.status === 'present').length;
    return Math.round((present / attendanceRecords.length) * 100);
  }, [attendanceRecords]);

  const studentHomeworkAvg = useMemo(() => {
    const mine = submissions.filter(
      (s) => s.studentId === (activeStudent?.id || selectedStudentId) && typeof s.score === 'number'
    );
    if (mine.length === 0) return 88;
    const pct = mine.reduce((acc, s) => acc + ((s.score || 0) / (s.maxScore || 100)) * 100, 0) / mine.length;
    return Math.round(pct);
  }, [submissions, activeStudent, selectedStudentId]);

  const studentPlans = useMemo(
    () => plans.filter((p) => p.studentId === (activeStudent?.id || selectedStudentId)),
    [plans, activeStudent, selectedStudentId]
  );

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;
    const subj = diagnostics.find((d) => d.name === focusSubject) || weakestSubject;
    if (!subj) return;
    const saved = upsertAcademicActionPlan({
      studentId: activeStudent.id,
      studentName: activeStudent.name,
      gradeLevel: activeStudent.departmentOrGrade || activeCard?.gradeLevel || 'Grade 7',
      focusSubject: subj.name,
      currentScore: subj.totalScore,
      targetScore: Math.min(100, Math.max(subj.totalScore + 1, targetScore)),
      routineOm: subj.recommendationOm,
      routineEn: subj.recommendationEn,
      routineAm: subj.recommendationAm,
      createdBy: actorName,
    });
    onNotify(`Study Plan Saved: ${saved.studentName} — ${saved.focusSubject}`);
  };

  const handleAcknowledge = (planId: string) => {
    const res = acknowledgeAcademicActionPlan(planId, actorName);
    if (!res) return;
    onNotify(`Acknowledged: ${res.focusSubject}`);
  };

  const titleText =
    currentLang === 'om'
      ? 'Gorsaa Barnootaa Afaan Sadii & Argannoo Dadhabinaa'
      : currentLang === 'am'
      ? 'ባለሶስት ቋንቋ የትምህርት አማካሪ እና የድጋፍ እቅድ'
      : 'Trilingual Academic Advisor & Weakness Finder';

  return (
    <div className="space-y-6">
      {/* Header & Student Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
                <Target className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0f1e36]">{titleText}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {currentLang === 'om'
                ? 'Qabxii Report Card, argama daree fi hojii manaa irratti hundaa’uun karoora fooyya’insaa afaan sadiin qopheessa.'
                : 'Computes subject strengths & priority focus areas directly from official report cards, attendance, and homework.'}
            </p>
          </div>

          {(viewerRole === 'teacher' || viewerRole === 'admin') && (
            <select
              value={activeStudent?.id || selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
            >
              {students.map((stu) => (
                <option key={stu.id} value={stu.id}>
                  {stu.name} ({stu.departmentOrGrade || 'Grade 7'})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 3 Diagnostic KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">Report Card Avg</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0f1e36] mt-0.5">
              {activeCard ? activeCard.averagePercentage.toFixed(1) : '90.0'}%
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold uppercase text-slate-500">Attendance &amp; Homework</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
              {attendanceRate}% <span className="text-xs font-sans text-slate-500">• HW {studentHomeworkAvg}%</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="text-[11px] font-bold uppercase text-amber-800">
              {currentLang === 'om' ? 'Barnoota Xiyyeeffannoo' : 'Priority Focus Subject'}
            </div>
            <div className="text-sm font-bold text-[#0f1e36] mt-1 truncate">
              {weakestSubject ? `${weakestSubject.name} (${weakestSubject.totalScore}%)` : 'All Subjects Strong'}
            </div>
          </div>
        </div>
      </div>

      {/* Subject-by-Subject Weakness Matrix */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#0f1e36]">
            {currentLang === 'om'
              ? 'Xiinxala Qabxii Gosa Barnootaa'
              : 'Subject Mastery & Study Guidance'}
          </h4>
          <span className="text-xs text-slate-500 font-mono">
            {activeStudent?.name} • {activeCard?.gradeLevel}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {diagnostics.map((d) => (
            <div key={d.code} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">{d.code}</span>
                  <span className="font-bold text-sm text-[#0f1e36]">{d.name}</span>
                  {d.tier === 'strong' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Strong (&ge;85%)</span>
                    </span>
                  ) : d.tier === 'on_track' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700">
                      <span>On Track (75–84%)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Needs Focus (&lt;75%)</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  {currentLang === 'om'
                    ? d.recommendationOm
                    : currentLang === 'am'
                    ? d.recommendationAm
                    : d.recommendationEn}
                </p>
              </div>

              <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums text-xs">
                <span className="text-slate-500">Q: {d.quizScore}/20</span>
                <span className="text-slate-500">M: {d.midtermScore}/30</span>
                <span className="text-slate-500">F: {d.finalScore}/50</span>
                <span className="text-base font-bold text-[#0f1e36] w-12 text-right">{d.totalScore}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Teacher / Admin Action Plan Creator */}
      {(viewerRole === 'teacher' || viewerRole === 'admin') && diagnostics.length > 0 && (
        <form
          onSubmit={handleSavePlan}
          className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row items-end gap-3"
        >
          <div className="flex-1 w-full">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {currentLang === 'om' ? 'Gosa Barnootaa Karoora Qophaa’uuf' : 'Target Subject for Action Plan'}
            </label>
            <select
              value={focusSubject}
              onChange={(e) => setFocusSubject(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
            >
              {diagnostics.map((d) => (
                <option key={d.code} value={d.name}>
                  {d.name} ({d.totalScore}%)
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-36">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Target (%)</label>
            <input
              type="number"
              min={60}
              max={100}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            />
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white text-xs font-bold rounded-lg transition cursor-pointer shrink-0"
          >
            {currentLang === 'om' ? 'Karoora Afaan 3 Ergi' : 'Publish Trilingual Action Plan'}
          </button>
        </form>
      )}

      {/* Published Trilingual Study Action Plans */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0f1e36]">
          <BookOpenCheck className="w-4 h-4 text-emerald-600" />
          <span>
            {currentLang === 'om'
              ? 'Karoorawwan Qo’annoo Afaan Sadii (Active Study Plans)'
              : 'Published Trilingual Study Action Plans'}
          </span>
        </div>

        {studentPlans.length === 0 ? (
          <p className="text-xs text-slate-500">
            {currentLang === 'om'
              ? 'Barataa kanaaf karoorri dabalataa hin galmoofne.'
              : 'No separate study action plan published for this student yet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {studentPlans.map((plan) => (
              <div key={plan.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-[#0f1e36]">
                      {plan.focusSubject} •{' '}
                      <span className="font-mono tabular-nums text-amber-700">
                        {plan.currentScore}% &rarr; {plan.targetScore}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Prepared by {plan.createdBy} ({plan.createdAt})
                    </div>
                  </div>
                  {plan.parentAcknowledged ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Maatiin Mirkaneesse ({plan.acknowledgedAt})</span>
                    </span>
                  ) : viewerRole === 'parent' ? (
                    <button
                      type="button"
                      onClick={() => handleAcknowledge(plan.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      {currentLang === 'om' ? 'Hordofuuf Mirkaneessi' : 'Acknowledge Study Plan'}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-amber-700">Awaiting Parent Confirmation</span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Afaan Oromoo</div>
                    <p className="text-slate-700">{plan.routineOm}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">English</div>
                    <p className="text-slate-700">{plan.routineEn}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">አማርኛ</div>
                    <p className="text-slate-700">{plan.routineAm}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
