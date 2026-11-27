import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ShieldCheck,
  QrCode,
  Plus,
  CheckCircle2,
  XCircle,
  KeyRound,
  UserCheck,
  Phone
} from 'lucide-react';
import { Language, StudentPickupPass, UserRole } from '../types';
import {
  cancelPickupPass,
  createStudentPickupPass,
  getStoredPickupPasses,
  getStoredUsers,
  verifyAndCompletePickupPass
} from '../data/mockData';

interface VisitorPickupPassPanelProps {
  currentLang: Language;
  viewerRole: UserRole;
  viewerName: string;
  linkedStudent?: { id: string; name: string; grade?: string };
  onNotify?: (msg: string) => void;
}

export const VisitorPickupPassPanel: React.FC<VisitorPickupPassPanelProps> = ({
  currentLang,
  viewerRole,
  viewerName,
  linkedStudent,
  onNotify
}) => {
  const isAdmin = viewerRole === 'admin' || viewerRole === 'employee';
  const [passes, setPasses] = useState<StudentPickupPass[]>(() => getStoredPickupPasses());
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  // Gate guard verification input
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Issue Pass Form
  const students = getStoredUsers().filter((u) => u.role === 'student');
  const [selectedStuId, setSelectedStuId] = useState<string>(
    linkedStudent?.id || students[0]?.id || '151'
  );
  const [authPerson, setAuthPerson] = useState('');
  const [relationship, setRelationship] = useState('Uncle / Aunt');
  const [authPhone, setAuthPhone] = useState('0911000000');
  const [reason, setReason] = useState('Early afternoon family pickup');
  const [validDate, setValidDate] = useState(() => new Date().toISOString().slice(0, 10));

  const visiblePasses = isAdmin
    ? passes
    : passes.filter((p) => !linkedStudent || p.studentId === linkedStudent.id);

  useEffect(() => {
    let active = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const p of visiblePasses.slice(0, 12)) {
        try {
          next[p.id] = await QRCode.toDataURL(
            JSON.stringify({
              type: 'CHILIMO_PICKUP_PASS',
              passCode: p.passCode,
              studentId: p.studentId,
              authorized: p.authorizedPersonName
            }),
            { width: 120, margin: 1 }
          );
        } catch {
          // Ignore single QR failure
        }
      }
      if (active) setQrMap(next);
    })();
    return () => {
      active = false;
    };
  }, [passes]);

  const handleIssuePass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authPerson.trim()) return;
    const stu = students.find((s) => s.id === selectedStuId) || linkedStudent;
    const updated = createStudentPickupPass({
      studentId: stu?.id || '151',
      studentName: stu?.name || 'Student',
      gradeLevel:
        ('departmentOrGrade' in (stu || {}) ? (stu as { departmentOrGrade?: string }).departmentOrGrade : linkedStudent?.grade) ||
        'Grade 7',
      authorizedPersonName: authPerson.trim(),
      relationship,
      authorizedPhone: authPhone.trim(),
      reason: reason.trim(),
      validDate,
      issuedByName: viewerName
    });
    setPasses(updated);
    setAuthPerson('');
    onNotify?.('Hayyamni fuudhaa QR (Child Pickup Pass) milkaa’inaan uumameera!');
  };

  const handleVerifySubmit = (e?: React.FormEvent, explicitCode?: string) => {
    e?.preventDefault();
    const targetCode = explicitCode ?? verifyCode;
    if (!targetCode.trim()) return;
    const res = verifyAndCompletePickupPass(targetCode, viewerName);
    setVerifyFeedback({ ok: res.ok, message: res.message });
    setPasses(res.passes);
    if (res.ok) {
      setVerifyCode('');
      onNotify?.(res.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-600" />
            <span>
              {currentLang === 'om'
                ? 'Hayyama Fudhannaa Daa’imaa QR (Verified Child Pickup Pass)'
                : 'Authorized Guardian Early-Pickup & Gate QR Pass'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            One-time cryptographic pickup pass ensuring only parent-authorized relatives or drivers can sign out a student.
          </p>
        </div>
      </div>

      {/* Guard / Admin Gate Handover Box */}
      {isAdmin && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h4 className="font-bold text-sm text-[#0f1e36] flex items-center gap-2">
            <QrCode className="w-4 h-4 text-amber-600" />
            <span>Security Desk: Verify &amp; Release Child Pickup Pass</span>
          </h4>
          <form onSubmit={(e) => handleVerifySubmit(e)} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="Enter Pickup Pass Code (e.g. PASS-2026-151A)"
              className="flex-1 min-w-[240px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Verify &amp; Confirm Handover
            </button>
          </form>

          {verifyFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                verifyFeedback.ok
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {verifyFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{verifyFeedback.message}</span>
            </div>
          )}
        </div>
      )}

      {/* Split Layout: Issue Pass Form + Active Passes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleIssuePass}
          className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4 h-fit"
        >
          <h4 className="font-serif text-base font-bold text-[#0f1e36] flex items-center gap-2 pb-2 border-b border-slate-100">
            <Plus className="w-4 h-4 text-amber-600" />
            <span>Issue 1-Time Pickup Pass</span>
          </h4>

          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Student</label>
              <select
                value={selectedStuId}
                onChange={(e) => setSelectedStuId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (ID {s.id})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Authorized Pickup Person Name
            </label>
            <input
              type="text"
              required
              value={authPerson}
              onChange={(e) => setAuthPerson(e.target.value)}
              placeholder="e.g., Obbo Dawit Tolera"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Relationship</label>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                <option value="Mother / Father">Mother / Father</option>
                <option value="Uncle / Aunt">Uncle / Aunt</option>
                <option value="Older Sibling">Older Sibling</option>
                <option value="Family Driver">Family Driver</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                type="text"
                required
                value={authPhone}
                onChange={(e) => setAuthPhone(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Valid Date</label>
              <input
                type="date"
                value={validDate}
                onChange={(e) => setValidDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Reason</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold cursor-pointer"
          >
            Generate Verified QR Pass
          </button>
        </form>

        {/* Passes List */}
        <div className="lg:col-span-7 space-y-4">
          {visiblePasses.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                {qrMap[p.id] ? (
                  <img
                    src={qrMap[p.id]}
                    alt={p.passCode}
                    className="w-20 h-20 rounded-lg border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <QrCode className="w-8 h-8 text-slate-400" />
                  </div>
                )}

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0f1e36]">{p.passCode}</span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`font-mono font-bold uppercase ${
                        p.status === 'active'
                          ? 'text-emerald-700'
                          : p.status === 'used'
                          ? 'text-sky-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>

                  <h5 className="font-serif text-sm font-bold text-slate-900">
                    {p.studentName} ({p.gradeLevel})
                  </h5>

                  <div className="text-xs text-slate-700 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <UserCheck className="w-3.5 h-3.5 text-amber-600" />
                      {p.authorizedPersonName} ({p.relationship})
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                      <Phone className="w-3 h-3" />
                      {p.authorizedPhone}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-500">
                    Valid: {p.validDate} · Issued by {p.issuedByName} · {p.reason}
                  </div>

                  {p.verifiedAt && (
                    <div className="text-[11px] text-sky-700 font-semibold">
                      Released at {p.verifiedAt} · Verified by {p.verifiedByGuard}
                    </div>
                  )}
                </div>
              </div>

              {p.status === 'active' && (
                <div className="flex flex-col gap-2 shrink-0">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleVerifySubmit(undefined, p.passCode)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Confirm Handover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPasses(cancelPickupPass(p.id));
                      onNotify?.(`Pass ${p.passCode} haqameera.`);
                    }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Cancel Pass
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
