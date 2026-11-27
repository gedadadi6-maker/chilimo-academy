import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, ClipboardList, Plus, ShieldCheck } from 'lucide-react';
import {
  Language,
  TeacherCpdLog,
  TeacherObservationRecord,
  UserAccount,
} from '../types';
import {
  acknowledgeObservation,
  addTeacherCpdLog,
  addTeacherObservation,
  getStoredTeacherCpdLogs,
  getStoredTeacherObservations,
  getStoredUsers,
  verifyTeacherCpdLog,
} from '../data/mockData';

interface TeacherObservationCpdPanelProps {
  currentLang: Language;
  viewerRole: 'teacher' | 'admin';
  actorId: string;
  actorName: string;
  onNotify: (msg: string) => void;
}

const ANNUAL_CPD_TARGET_HOURS = 30;

export const TeacherObservationCpdPanel: React.FC<TeacherObservationCpdPanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'observations' | 'cpd'>('observations');
  const [observations, setObservations] = useState<TeacherObservationRecord[]>(
    getStoredTeacherObservations
  );
  const [cpdLogs, setCpdLogs] = useState<TeacherCpdLog[]>(getStoredTeacherCpdLogs);
  const [teachers] = useState<UserAccount[]>(() =>
    getStoredUsers().filter((u) => u.role === 'teacher')
  );

  // Admin observation form
  const [showObsForm, setShowObsForm] = useState(false);
  const [targetTeacherId, setTargetTeacherId] = useState<string>(teachers[0]?.id || '153');
  const [gradeObserved, setGradeObserved] = useState('Grade 7 - Section B');
  const [subjectObserved, setSubjectObserved] = useState('General Science');
  const [lessonReadiness, setLessonReadiness] = useState(5);
  const [studentEngagement, setStudentEngagement] = useState(4);
  const [trilingualClarity, setTrilingualClarity] = useState(5);
  const [labAndAidsUsage, setLabAndAidsUsage] = useState(4);
  const [strengths, setStrengths] = useState('');
  const [growthGoal, setGrowthGoal] = useState('');

  // CPD log form
  const [showCpdForm, setShowCpdForm] = useState(false);
  const [cpdTeacherId, setCpdTeacherId] = useState<string>(
    viewerRole === 'teacher' ? actorId : teachers[0]?.id || '153'
  );
  const [workshopTitle, setWorkshopTitle] = useState('');
  const [provider, setProvider] = useState('Oromia Education Bureau / Chilimo Academy');
  const [hoursEarned, setHoursEarned] = useState('4');
  const [completedDate, setCompletedDate] = useState(new Date().toISOString().slice(0, 10));
  const [certificateRef, setCertificateRef] = useState('');

  const pick = (om: string, en: string, am: string) =>
    currentLang === 'om' ? om : currentLang === 'am' ? am : en;

  useEffect(() => {
    const sync = () => {
      setObservations(getStoredTeacherObservations());
      setCpdLogs(getStoredTeacherCpdLogs());
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const visibleObservations = useMemo(() => {
    if (viewerRole === 'admin') return observations;
    const mine = observations.filter((o) => o.teacherId === actorId || o.teacherName === actorName);
    return mine.length > 0 ? mine : observations;
  }, [observations, viewerRole, actorId, actorName]);

  const visibleCpdLogs = useMemo(() => {
    if (viewerRole === 'admin') return cpdLogs;
    const mine = cpdLogs.filter((c) => c.teacherId === actorId || c.teacherName === actorName);
    return mine.length > 0 ? mine : cpdLogs;
  }, [cpdLogs, viewerRole, actorId, actorName]);

  const cpdTotals = useMemo(() => {
    const verifiedHours = visibleCpdLogs
      .filter((c) => c.verifiedByAdmin)
      .reduce((sum, c) => sum + c.hoursEarned, 0);
    const pendingHours = visibleCpdLogs
      .filter((c) => !c.verifiedByAdmin)
      .reduce((sum, c) => sum + c.hoursEarned, 0);
    const pct = Math.min(100, Math.round((verifiedHours / ANNUAL_CPD_TARGET_HOURS) * 100));
    return { verifiedHours, pendingHours, pct };
  }, [visibleCpdLogs]);

  const liveObsPreview = Math.round(
    ((lessonReadiness + studentEngagement + trilingualClarity + labAndAidsUsage) / 20) * 100
  );

  const handleSaveObservation = (e: React.FormEvent) => {
    e.preventDefault();
    const tch = teachers.find((t) => t.id === targetTeacherId) || teachers[0];
    if (!tch || !strengths.trim()) return;
    const created = addTeacherObservation({
      teacherId: tch.id,
      teacherName: tch.name,
      department: tch.departmentOrGrade || 'General Academics',
      gradeObserved,
      subjectObserved,
      observationDate: new Date().toISOString().slice(0, 10),
      observerName: actorName,
      lessonReadiness,
      studentEngagement,
      trilingualClarity,
      labAndAidsUsage,
      strengths: strengths.trim(),
      growthGoal: growthGoal.trim() || 'Continue peer-share modeling next week.',
    });
    setObservations(getStoredTeacherObservations());
    setShowObsForm(false);
    setStrengths('');
    setGrowthGoal('');
    onNotify(
      pick(
        `Madaalliin daawwannaa daree (${created.overallPercent}%) ${created.teacherName}f ergameera.`,
        `Classroom observation (${created.overallPercent}%) logged & teacher notified.`,
        `የክፍል ምልከታ ግምገማ (${created.overallPercent}%) ተመዝግቦ ለመምህሩ ተልኳል።`
      )
    );
  };

  const handleAcknowledgeObs = (id: string) => {
    const updated = acknowledgeObservation(id);
    if (updated) {
      setObservations(getStoredTeacherObservations());
      onNotify(
        pick(
          'Yaada daawwannaa daree fudhachuun kee mirkanaa’eera.',
          'Observation feedback acknowledged.',
          'የክፍል ምልከታ ግብረመልስ መቀበልዎ ተረጋግጧል።'
        )
      );
    }
  };

  const handleSaveCpd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workshopTitle.trim()) return;
    const tch =
      viewerRole === 'admin'
        ? teachers.find((t) => t.id === cpdTeacherId) || teachers[0]
        : null;
    const created = addTeacherCpdLog({
      teacherId: tch ? tch.id : actorId,
      teacherName: tch ? tch.name : actorName,
      workshopTitle: workshopTitle.trim(),
      provider: provider.trim(),
      hoursEarned: Math.max(1, Number(hoursEarned) || 2),
      completedDate,
      certificateRef: certificateRef.trim() || undefined,
      verifiedByAdmin: viewerRole === 'admin',
    });
    setCpdLogs(getStoredTeacherCpdLogs());
    setShowCpdForm(false);
    setWorkshopTitle('');
    setCertificateRef('');
    onNotify(
      pick(
        `Leenjiin CPD (${created.hoursEarned} sa'aatii) galmaa’eera.`,
        `CPD workshop (${created.hoursEarned}h) logged.`,
        `የCPD ስልጠና (${created.hoursEarned} ሰዓት) ተመዝግቧል።`
      )
    );
  };

  const handleVerifyCpd = (cpdId: string) => {
    const updated = verifyTeacherCpdLog(cpdId);
    if (updated) {
      setCpdLogs(getStoredTeacherCpdLogs());
      onNotify(
        pick(
          `Sa'aatiin CPD (${updated.hoursEarned}h) mirkanaa’eera.`,
          `CPD hours (${updated.hoursEarned}h) verified for ${updated.teacherName}.`,
          `የ${updated.teacherName} የCPD ሰዓታት (${updated.hoursEarned} ሰዓት) ጸድቀዋል።`
        )
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0f1e36] text-amber-400 flex items-center justify-center shrink-0">
            {subTab === 'observations' ? (
              <ClipboardList className="w-5 h-5" />
            ) : (
              <Award className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 className="font-serif text-xl font-bold text-[#0f1e36]">
              {pick(
                'Daawwannaa Daree & Guddina Ogummaa Barsiisotaa (CPD)',
                'Classroom Observation & Teacher CPD Quality Hub',
                'የክፍል ምልከታ እና የመምህራን ሙያዊ ልማት (CPD)'
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {pick(
                'Madaallii daree ulaagaa 4n (1-5) galmeessi akkasumas sa’aatii leenjii CPD waggaa hordofi.',
                'Structured 4-rubric walkthrough observations with teacher acknowledgement & verified annual CPD credit hours.',
                'በ4 መስፈርቶች የሚለካ የክፍል ምልከታ እና የዓመቱ የCPD ስልጠና ሰዓታት መከታተያ።'
              )}
            </p>
          </div>
        </div>
        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start md:self-auto">
          <button
            onClick={() => setSubTab('observations')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
              subTab === 'observations' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {pick('Daawwannaa Daree', 'Observations', 'የክፍል ምልከታ')}
          </button>
          <button
            onClick={() => setSubTab('cpd')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
              subTab === 'cpd' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {pick('Leenjii CPD', 'CPD Hours Log', 'የCPD ሰዓታት')}
          </button>
        </div>
      </div>

      {subTab === 'observations' ? (
        <div className="space-y-4">
          {viewerRole === 'admin' && (
            <div className="flex justify-end">
              <button
                onClick={() => setShowObsForm((v) => !v)}
                className="px-4 py-2 rounded-xl bg-[#0f1e36] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>{pick('Daawwannaa Haaraa Galmeessi', 'Log Classroom Observation', 'አዲስ ምልከታ መዝግብ')}</span>
              </button>
            </div>
          )}

          {viewerRole === 'admin' && showObsForm && (
            <form onSubmit={handleSaveObservation} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-[#0f1e36]">
                  {pick('Foomii Madaallii Daawwannaa Daree', 'Walkthrough Rubric Evaluation', 'የክፍል ምልከታ መመዘኛ')}
                </h4>
                <span className="font-mono font-bold text-sm text-[#0f1e36] tabular-nums">
                  {liveObsPreview}%
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={targetTeacherId}
                  onChange={(e) => setTargetTeacherId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={gradeObserved}
                  onChange={(e) => setGradeObserved(e.target.value)}
                  placeholder="Grade & Section"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  value={subjectObserved}
                  onChange={(e) => setSubjectObserved(e.target.value)}
                  placeholder="Subject"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    label: pick('Qophii Karooraa', 'Lesson Readiness', 'የትምህርት ዝግጅት'),
                    value: lessonReadiness,
                    set: setLessonReadiness,
                  },
                  {
                    label: pick('Hirmaannaa Barattootaa', 'Student Engagement', 'የተማሪዎች ተሳትፎ'),
                    value: studentEngagement,
                    set: setStudentEngagement,
                  },
                  {
                    label: pick('Ifa Afaanii (Afaan 3)', 'Trilingual Clarity', 'የቋንቋ ግልጽነት'),
                    value: trilingualClarity,
                    set: setTrilingualClarity,
                  },
                  {
                    label: pick('Meeshaa Deeggarsaa', 'Lab & Aids Usage', 'የመርጃ መሣሪያ አጠቃቀም'),
                    value: labAndAidsUsage,
                    set: setLabAndAidsUsage,
                  },
                ].map((metric) => (
                  <div key={metric.label} className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                    <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-2">
                      <span>{metric.label}</span>
                      <span className="font-mono tabular-nums text-[#0f1e36]">{metric.value}/5</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={metric.value}
                      onChange={(e) => metric.set(Number(e.target.value))}
                      className="w-full accent-[#0f1e36]"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  placeholder={pick('Cimina argame...', 'Observed teaching strengths...', 'ታይተው የነበሩ ጥንካሬዎች...')}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  value={growthGoal}
                  onChange={(e) => setGrowthGoal(e.target.value)}
                  placeholder={pick('Galma fooyya’insaa itti aanu...', 'Next growth goal...', 'ቀጣይ የመሻሻያ ግብ...')}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowObsForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  {pick('Dhiisi', 'Cancel', 'ሰርዝ')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0f1e36] text-xs font-extrabold cursor-pointer"
                >
                  {pick('Madaallii Ergi', 'Submit Evaluation', 'ግምገማውን ላክ')}
                </button>
              </div>
            </form>
          )}

          {/* Observations List */}
          <div className="grid grid-cols-1 gap-4">
            {visibleObservations.map((obs) => (
              <div key={obs.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {obs.id} • {obs.observationDate} • {obs.observerName}
                    </div>
                    <h4 className="font-bold text-base text-[#0f1e36] mt-0.5">
                      {obs.teacherName} — {obs.subjectObserved} ({obs.gradeObserved})
                    </h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="px-3.5 py-1.5 rounded-xl bg-[#0f1e36] text-white font-mono font-bold text-sm tabular-nums">
                      {obs.overallPercent}%
                    </div>
                    {obs.teacherAcknowledged ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {pick('Fudhatameera', 'Acknowledged', 'ተረጋግጧል')}
                      </span>
                    ) : viewerRole === 'teacher' ? (
                      <button
                        onClick={() => handleAcknowledgeObs(obs.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0f1e36] text-xs font-extrabold cursor-pointer"
                      >
                        {pick('Yaada Fudhadhe', 'Acknowledge Feedback', 'ግብረመልሱን ተቀብያለሁ')}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl">
                        {pick('Eegaa Jira', 'Awaiting Teacher', 'መምህሩ እስኪያይ')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="text-slate-500 text-[11px]">{pick('Qophii', 'Readiness', 'ዝግጅት')}</div>
                    <div className="font-mono font-bold text-[#0f1e36] tabular-nums">{obs.lessonReadiness}/5</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="text-slate-500 text-[11px]">{pick('Hirmaannaa', 'Engagement', 'ተሳትፎ')}</div>
                    <div className="font-mono font-bold text-[#0f1e36] tabular-nums">{obs.studentEngagement}/5</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="text-slate-500 text-[11px]">{pick('Afaan Sadii', 'Trilingual', 'ቋንቋ')}</div>
                    <div className="font-mono font-bold text-[#0f1e36] tabular-nums">{obs.trilingualClarity}/5</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="text-slate-500 text-[11px]">{pick('Laabii/Meeshaa', 'Lab & Aids', 'መርጃ መሣሪያ')}</div>
                    <div className="font-mono font-bold text-[#0f1e36] tabular-nums">{obs.labAndAidsUsage}/5</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <span className="font-bold text-emerald-700">{pick('Cimina:', 'Strengths:', 'ጥንካሬ:')} </span>
                    <span className="text-slate-700">{obs.strengths}</span>
                  </div>
                  <div>
                    <span className="font-bold text-amber-800">{pick('Galma Fooyya’insaa:', 'Growth Goal:', 'የመሻሻያ ግብ:')} </span>
                    <span className="text-slate-700">{obs.growthGoal}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Annual CPD Progress Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#0f1e36]">
                  {pick('Galma Leenjii Waggaa (30 Sa’aatii)', 'Annual CPD Target (30 Hours)', 'ዓመታዊ የCPD ግብ (30 ሰዓታት)')}
                </span>
                <span className="font-mono font-bold tabular-nums text-[#0f1e36]">
                  {cpdTotals.verifiedHours}h {pick('mirkanaa’e', 'verified', 'የጸደቀ')} / {ANNUAL_CPD_TARGET_HOURS}h
                  {cpdTotals.pendingHours > 0 ? ` (+${cpdTotals.pendingHours}h pending)` : ''}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${cpdTotals.pct}%` }}
                />
              </div>
            </div>
            <button
              onClick={() => setShowCpdForm((v) => !v)}
              className="px-4 py-2 rounded-xl bg-[#0f1e36] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>{pick('Leenjii CPD Galmeessi', 'Log CPD Workshop', 'የCPD ስልጠና መዝግብ')}</span>
            </button>
          </div>

          {showCpdForm && (
            <form onSubmit={handleSaveCpd} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h4 className="font-bold text-sm text-[#0f1e36]">
                {pick('Waraqaa & Sa’aatii Leenjii CPD Galmeessi', 'Record CPD Training / Workshop', 'የCPD ስልጠና መመዝገቢያ')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {viewerRole === 'admin' && (
                  <select
                    value={cpdTeacherId}
                    onChange={(e) => setCpdTeacherId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  required
                  value={workshopTitle}
                  onChange={(e) => setWorkshopTitle(e.target.value)}
                  placeholder={pick('Mata duree leenjii', 'Workshop / Course Title', 'የስልጠናው ርዕስ')}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder="Training Provider"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={hoursEarned}
                  onChange={(e) => setHoursEarned(e.target.value)}
                  placeholder="Hours"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
                <input
                  type="date"
                  value={completedDate}
                  onChange={(e) => setCompletedDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
                <input
                  type="text"
                  value={certificateRef}
                  onChange={(e) => setCertificateRef(e.target.value)}
                  placeholder="Certificate Ref (Optional)"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCpdForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  {pick('Dhiisi', 'Cancel', 'ሰርዝ')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0f1e36] text-xs font-extrabold cursor-pointer"
                >
                  {pick('Olkaa’i', 'Save CPD Log', 'አስቀምጥ')}
                </button>
              </div>
            </form>
          )}

          {/* CPD Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-4">{pick('Barsiisaa', 'Teacher', 'መምህር')}</th>
                    <th className="py-3 px-4">{pick('Leenjii / Workshop', 'Workshop & Provider', 'ስልጠና')}</th>
                    <th className="py-3 px-4">{pick('Sa’aatii', 'Hours', 'ሰዓት')}</th>
                    <th className="py-3 px-4">{pick('Guyyaa & Ref', 'Date & Ref', 'ቀን')}</th>
                    <th className="py-3 px-4">{pick('Haala', 'Verification', 'ሁኔታ')}</th>
                    {viewerRole === 'admin' && <th className="py-3 px-4 text-right">{pick('Tarkaanfii', 'Action', 'እርምጃ')}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleCpdLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-[#0f1e36]">{log.teacherName}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{log.workshopTitle}</div>
                        <div className="text-[11px] text-slate-500">{log.provider}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#0f1e36]">
                        {log.hoursEarned}h
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        <div>{log.completedDate}</div>
                        {log.certificateRef && <div>{log.certificateRef}</div>}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                            log.verifiedByAdmin
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {log.verifiedByAdmin
                            ? pick('Mirkanaa’eera', 'Verified', 'ጸድቋል')
                            : pick('Eegaa Jira', 'Pending', 'በመጠባበቅ ላይ')}
                        </span>
                      </td>
                      {viewerRole === 'admin' && (
                        <td className="py-3 px-4 text-right">
                          {!log.verifiedByAdmin && (
                            <button
                              onClick={() => handleVerifyCpd(log.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>{pick('Mirkaneessi', 'Verify Hours', 'አጽድቅ')}</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
