import React, { useMemo, useState } from 'react';
import {
  Award,
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  Search,
  Star,
  UserCheck,
  MessageSquare
} from 'lucide-react';
import {
  Language,
  StudentInterventionRecord,
  StudentMeritRecord
} from '../types';
import {
  CHILIMO_INFO,
  createStudentIntervention,
  getStoredBills,
  getStoredGateScanLogs,
  getStoredInterventions,
  getStoredMeritRecords,
  getStoredReportCards,
  getStoredUsers,
  saveMeritRecord,
  updateInterventionStatus
} from '../data/mockData';

interface StudentInterventionAndMeritPanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'teacher' | 'student' | 'parent';
  viewerName: string;
  viewerId: string;
  linkedStudentId?: string;
  onNotify?: (msg: string) => void;
}

const MERIT_PRESETS = [
  { label: 'Cimina Barnootaa (Academic Excellence)', points: 10 },
  { label: 'Safuu fi Naamusa Gaarii (Exemplary Conduct)', points: 10 },
  { label: 'Hoggansa Gumii (Club Leadership)', points: 8 },
  { label: 'Dubbisa Kitaabaa (Reading Champion)', points: 8 },
  { label: 'Argama 100% (Perfect Attendance)', points: 12 },
  { label: 'Late / Missing Task Follow-up', points: -3 }
];

export const StudentInterventionAndMeritPanel: React.FC<StudentInterventionAndMeritPanelProps> = ({
  currentLang,
  viewerRole,
  viewerName,
  linkedStudentId,
  onNotify
}) => {
  const isStaff = viewerRole === 'admin' || viewerRole === 'teacher';
  const [merits, setMerits] = useState<StudentMeritRecord[]>(() => getStoredMeritRecords());
  const [interventions, setInterventions] = useState<StudentInterventionRecord[]>(() =>
    getStoredInterventions()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [signalFilter, setSignalFilter] = useState<'all' | 'support_needed' | 'honors'>('all');

  // Staff modal/drawer states
  const [selectedStudentId, setSelectedStudentId] = useState<string>(linkedStudentId || '151');
  const [showMeritForm, setShowMeritForm] = useState(false);
  const [meritCategory, setMeritCategory] = useState(MERIT_PRESETS[0].label);
  const [meritPoints, setMeritPoints] = useState<number>(10);
  const [meritReason, setMeritReason] = useState('');

  const [showInterventionForm, setShowInterventionForm] = useState(false);
  const [intCategory, setIntCategory] =
    useState<StudentInterventionRecord['signalCategory']>('academic');
  const [intSeverity, setIntSeverity] =
    useState<StudentInterventionRecord['severity']>('support_needed');
  const [intPlan, setIntPlan] = useState('');
  const [notifyParent, setNotifyParent] = useState(true);

  const users = useMemo(() => getStoredUsers(), []);
  const reportCards = useMemo(() => getStoredReportCards(), []);
  const bills = useMemo(() => getStoredBills(), []);
  const gateLogs = useMemo(() => getStoredGateScanLogs(), []);

  const students = useMemo(() => users.filter((u) => u.role === 'student'), [users]);

  const radarRows = useMemo(() => {
    return students.map((stu) => {
      const rc = reportCards.find((r) => r.studentId === stu.id);
      const stuMerits = merits.filter(
        (m) => m.studentId === stu.id || m.studentName.toLowerCase() === stu.name.toLowerCase()
      );
      const netStars = stuMerits.reduce(
        (acc, m) => acc + (m.type === 'merit' ? m.points : -m.points),
        0
      );
      const unpaidBills = bills.filter(
        (b) => b.studentId === stu.id && b.status === 'unpaid'
      ).length;
      const flaggedScans = gateLogs.filter(
        (g) => g.cardHolderId === stu.id && g.status !== 'granted'
      ).length;

      const avgScore = rc ? rc.averagePercentage : 78;
      const needsSupport = avgScore < 68 || unpaidBills > 0 || flaggedScans >= 2 || netStars < 0;
      const isHonors = avgScore >= 85 && netStars >= 10 && unpaidBills === 0;

      return {
        student: stu,
        grade: rc?.gradeLevel || stu.departmentOrGrade || 'Grade 7',
        avgScore,
        rank: rc?.classRank ?? null,
        netStars,
        meritCount: stuMerits.length,
        unpaidBills,
        flaggedScans,
        needsSupport,
        isHonors
      };
    });
  }, [students, reportCards, merits, bills, gateLogs]);

  const filteredRadar = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return radarRows.filter((row) => {
      if (signalFilter === 'support_needed' && !row.needsSupport) return false;
      if (signalFilter === 'honors' && !row.isHonors) return false;
      if (!q) return true;
      return (
        row.student.name.toLowerCase().includes(q) ||
        row.student.id.toLowerCase().includes(q) ||
        row.grade.toLowerCase().includes(q)
      );
    });
  }, [radarRows, searchQuery, signalFilter]);

  const targetStudentId = !isStaff && linkedStudentId ? linkedStudentId : selectedStudentId;
  const targetStudent = students.find((s) => s.id === targetStudentId) || students[0];
  const targetMerits = merits.filter(
    (m) =>
      m.studentId === targetStudent?.id ||
      (targetStudent && m.studentName.toLowerCase() === targetStudent.name.toLowerCase())
  );
  const targetInterventions = interventions.filter(
    (i) => isStaff || i.studentId === targetStudent?.id
  );

  const targetNetPoints = targetMerits.reduce(
    (sum, m) => sum + (m.type === 'merit' ? m.points : -m.points),
    0
  );

  const handleAwardMerit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStudent || !meritReason.trim()) return;
    const rec: StudentMeritRecord = {
      id: `MRT-${Date.now().toString().slice(-5)}`,
      studentId: targetStudent.id,
      studentName: targetStudent.name,
      grade: targetStudent.departmentOrGrade || 'Grade 7',
      type: meritPoints >= 0 ? 'merit' : 'discipline',
      category: meritCategory,
      points: Math.abs(meritPoints),
      description: meritReason.trim(),
      actionTakenOrAward: meritPoints >= 0 ? meritCategory : 'Parent Follow-up & Counseling',
      recordedBy: viewerName,
      date: new Date().toISOString().slice(0, 10),
      parentNotified: true
    };
    saveMeritRecord(rec);
    setMerits(getStoredMeritRecords());
    setMeritReason('');
    setShowMeritForm(false);
    onNotify?.(`Badhaasni/Qabxiin (${rec.type.toUpperCase()}) ${targetStudent.name} tiif galmaa'eera.`);
  };

  const handleCreateIntervention = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStudent || !intPlan.trim()) return;
    const nextList = createStudentIntervention({
      studentId: targetStudent.id,
      studentName: targetStudent.name,
      gradeLevel: targetStudent.departmentOrGrade || 'Grade 7',
      signalCategory: intCategory,
      severity: intSeverity,
      actionPlan: intPlan.trim(),
      assignedBy: viewerName,
      parentNotified: notifyParent
    });
    setInterventions(nextList);
    setIntPlan('');
    setShowInterventionForm(false);
    onNotify?.(`Karoorri deeggarsaa ${targetStudent.name} galmaa'eera.`);
  };

  const handleDownloadHonorCertificatePng = () => {
    if (!targetStudent) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 990;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, 1400, 990);

    // Ornate double border
    ctx.strokeStyle = '#0f1e36';
    ctx.lineWidth = 14;
    ctx.strokeRect(36, 36, 1328, 918);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, 1288, 878);

    ctx.fillStyle = '#0f1e36';
    ctx.font = 'bold 28px serif';
    ctx.textAlign = 'center';
    ctx.fillText(CHILIMO_INFO.name + ' — BURAYU, OROMIA', 700, 140);

    ctx.fillStyle = '#b45309';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('WARAQAA BADHAASA CIMINAA FI SAFUU · MERIT HONOR CERTIFICATE', 700, 195);

    ctx.fillStyle = '#475569';
    ctx.font = '24px serif';
    ctx.fillText('This Official Recognition Is Proudly Presented To', 700, 290);

    ctx.fillStyle = '#0f1e36';
    ctx.font = 'bold 54px serif';
    ctx.fillText(targetStudent.name, 700, 380);

    ctx.fillStyle = '#64748b';
    ctx.font = '22px monospace';
    ctx.fillText(
      `Student ID: ${targetStudent.id} · ${targetStudent.departmentOrGrade || 'Burayu Campus'}`,
      700,
      435
    );

    ctx.fillStyle = '#1e293b';
    ctx.font = '24px sans-serif';
    ctx.fillText(
      `For outstanding academic diligence, Oromo ethical values (Safuu), and campus leadership`,
      700,
      530
    );
    ctx.fillText(
      `with a verified cumulative Merit Balance of ${targetNetPoints} Star Points.`,
      700,
      572
    );

    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(460, 625, 480, 90);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.strokeRect(460, 625, 480, 90);
    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`★ ${targetNetPoints} VERIFIED MERIT STARS`, 700, 680);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f1e36';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Geda Dadi — Principal / Director', 140, 845);
    ctx.fillText(`Issued: ${new Date().toISOString().slice(0, 10)}`, 950, 845);

    const link = document.createElement('a');
    link.download = `chilimo-honor-certificate-${targetStudent.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify?.(`Waraqaan badhaasa ${targetStudent.name} PNGn buufameera!`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-600" />
            <span>
              {isStaff
                ? 'Hordoffii Risqii & Badhaasa Barattootaa (Intervention Radar & Merits)'
                : 'Urjii Ciminaa & Waraqaa Badhaasaa (My Merit Stars & Action Plan)'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isStaff
              ? 'Cross-checks report cards, attendance, gate logs, and unpaid fees into real support plans.'
              : `Student: ${targetStudent?.name || 'Student'} · Verified Merit Points: ${targetNetPoints}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadHonorCertificatePng}
            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Honor Certificate PNG</span>
          </button>
          {isStaff && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowMeritForm((v) => !v);
                  setShowInterventionForm(false);
                }}
                className="px-3.5 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Star className="w-3.5 h-3.5 text-amber-400" />
                <span>Award Merit Star</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowInterventionForm((v) => !v);
                  setShowMeritForm(false);
                }}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Support Plan</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Staff Inline Forms */}
      {isStaff && showMeritForm && (
        <form
          onSubmit={handleAwardMerit}
          className="bg-white rounded-xl border border-amber-300 p-5 space-y-4"
        >
          <h4 className="font-bold text-sm text-[#0f1e36]">
            Award Merit Star / Conduct Point
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Student</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (ID {s.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <select
                value={meritCategory}
                onChange={(e) => {
                  const chosen = MERIT_PRESETS.find((p) => p.label === e.target.value);
                  setMeritCategory(e.target.value);
                  if (chosen) setMeritPoints(chosen.points);
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {MERIT_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label} ({p.points > 0 ? `+${p.points}` : p.points} pts)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Points (+/-)</label>
              <input
                type="number"
                value={meritPoints}
                onChange={(e) => setMeritPoints(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Teacher Remarks (Sababa Badhaasaa)
            </label>
            <input
              type="text"
              required
              value={meritReason}
              onChange={(e) => setMeritReason(e.target.value)}
              placeholder="e.g., Helped classmates in Science Fair & scored 98% on Qubee essay."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowMeritForm(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold text-white bg-[#0f1e36] rounded-lg cursor-pointer"
            >
              Save Merit Record
            </button>
          </div>
        </form>
      )}

      {isStaff && showInterventionForm && (
        <form
          onSubmit={handleCreateIntervention}
          className="bg-white rounded-xl border border-slate-300 p-5 space-y-4"
        >
          <h4 className="font-bold text-sm text-[#0f1e36]">
            Log Student Support & Parent Action Plan
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Student</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (ID {s.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Signal Area</label>
              <select
                value={intCategory}
                onChange={(e) =>
                  setIntCategory(e.target.value as StudentInterventionRecord['signalCategory'])
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                <option value="academic">Academic Support</option>
                <option value="attendance">Attendance / Late Arrival</option>
                <option value="conduct">Behavior / Conduct</option>
                <option value="fee_support">Bursar / Fee Plan</option>
                <option value="honors_track">Honors / Olympiad Nomination</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
              <select
                value={intSeverity}
                onChange={(e) =>
                  setIntSeverity(e.target.value as StudentInterventionRecord['severity'])
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                <option value="support_needed">Support Needed</option>
                <option value="monitor">Monitor</option>
                <option value="commendation">Commendation</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Action Plan</label>
            <input
              type="text"
              required
              value={intPlan}
              onChange={(e) => setIntPlan(e.target.value)}
              placeholder="e.g., After-school Math study club Tue/Thu + weekly parent check-in."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={notifyParent}
                onChange={(e) => setNotifyParent(e.target.checked)}
              />
              <span>Send copy directly to Parent Portal Inbox</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowInterventionForm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-[#0f1e36] rounded-lg cursor-pointer"
              >
                Publish Action Plan
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Staff Multi-Signal Radar Table */}
      {isStaff && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student ID, name, grade..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'all', label: 'All Students' },
                { id: 'support_needed', label: 'Support Alerts' },
                { id: 'honors', label: 'Honor Roll' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSignalFilter(tab.id as typeof signalFilter)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                    signalFilter === tab.id
                      ? 'bg-white text-[#0f1e36] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                  <th className="py-2.5 px-4">Student</th>
                  <th className="py-2.5 px-4">Grade</th>
                  <th className="py-2.5 px-4 text-right">Term Avg</th>
                  <th className="py-2.5 px-4 text-right">Merit Stars</th>
                  <th className="py-2.5 px-4 text-right">Unpaid Bills</th>
                  <th className="py-2.5 px-4">Signal Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRadar.map((row) => (
                  <tr key={row.student.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-slate-900">{row.student.name}</div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        ID {row.student.id}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{row.grade}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                      {row.avgScore.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-amber-700">
                      {row.netStars > 0 ? `+${row.netStars}` : row.netStars} ★
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {row.unpaidBills > 0 ? (
                        <span className="text-rose-700 font-bold">{row.unpaidBills} Due</span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">Cleared</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      {row.needsSupport ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Needs Follow-up</span>
                        </span>
                      ) : row.isHonors ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Honors Standing</span>
                        </span>
                      ) : (
                        <span className="text-slate-600 font-medium">On Track</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentId(row.student.id);
                          setShowMeritForm(true);
                          setShowInterventionForm(false);
                        }}
                        className="text-[#0f1e36] hover:underline font-bold mr-3 cursor-pointer"
                      >
                        + Star
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentId(row.student.id);
                          setShowInterventionForm(true);
                          setShowMeritForm(false);
                        }}
                        className="text-amber-700 hover:underline font-bold cursor-pointer"
                      >
                        Plan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Two-Column Split: Active Support Plans & Merit Star Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Support & Action Plans */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <h4 className="font-serif text-base font-bold text-[#0f1e36] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-amber-600" />
              <span>
                {currentLang === 'om'
                  ? 'Karoora Deeggarsa & Hordoffii (Action Plans)'
                  : 'Support & Honors Action Plans'}
              </span>
            </h4>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {targetInterventions.length} Records
            </span>
          </div>

          {targetInterventions.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No active follow-up plans recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {targetInterventions.map((item) => (
                <div key={item.id} className="py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      {item.studentName} · {item.gradeLevel}
                    </span>
                    <span
                      className={`font-mono font-bold uppercase text-[11px] ${
                        item.status === 'resolved'
                          ? 'text-emerald-700'
                          : item.severity === 'support_needed'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{item.actionPlan}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      {item.signalCategory} · {item.assignedBy} · {item.createdAt}
                      {item.parentNotified && (
                        <>
                          {' '}
                          · <MessageSquare className="w-3 h-3 inline text-emerald-600" /> Parent Notified
                        </>
                      )}
                    </span>
                    {isStaff && item.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = updateInterventionStatus(
                            item.id,
                            'resolved',
                            'Completed and verified'
                          );
                          setInterventions(updated);
                          onNotify?.('Karoorri deeggarsaa xumuramee mirkanaa’eera.');
                        }}
                        className="text-emerald-700 hover:underline font-bold cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Merit Star Timeline */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <h4 className="font-serif text-base font-bold text-[#0f1e36] flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-600" />
              <span>
                {isStaff
                  ? 'Recent School Merit & Conduct Log'
                  : `${targetStudent?.name || 'Student'} · Merit Stars (${targetNetPoints} ★)`}
              </span>
            </h4>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {(isStaff ? merits : targetMerits).length} Entries
            </span>
          </div>

          {(isStaff ? merits : targetMerits).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No merit stars awarded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {(isStaff ? merits : targetMerits).slice(0, 12).map((m) => (
                <div key={m.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      {m.studentName} · {m.category}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{m.description}</p>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {m.recordedBy} · {m.date} · {m.grade}
                    </div>
                  </div>
                  <div
                    className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                      m.type === 'merit' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {m.type === 'merit' ? `+${m.points}` : `-${m.points}`} ★
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
