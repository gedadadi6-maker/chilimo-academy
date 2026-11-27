import React, { useMemo, useState } from 'react';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Percent,
  Plus,
  RotateCcw,
  Users
} from 'lucide-react';
import {
  Language,
  TuitionInstallmentPlan,
  TuitionScholarshipGrant
} from '../types';
import {
  createInstallmentPlan,
  createScholarshipGrant,
  getStoredInstallmentPlans,
  getStoredScholarships,
  getStoredUsers,
  markInstallmentSlicePaid,
  revokeScholarshipGrant
} from '../data/mockData';
import { pickLang } from '../translations';

interface TuitionInstallmentScholarshipPanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'parent';
  actorName: string;
  linkedStudentId?: string;
  onNotify?: (msg: string) => void;
}

const GRANT_TYPE_LABELS: Record<
  TuitionScholarshipGrant['grantType'],
  { om: string; en: string }
> = {
  sibling_discount: { om: 'Hir’ina Obbolaa (Sibling)', en: 'Sibling Discount' },
  merit_scholarship: { om: 'Iskoolaarshiippii Qabxii (Merit)', en: 'Merit Scholarship' },
  need_based: { om: 'Deeggarsa Hawaasummaa (Need)', en: 'Need-Based Aid' },
  staff_child: { om: 'Ilma/Intala Hojjetaa (Staff)', en: 'Staff Child Waiver' }
};

export const TuitionInstallmentScholarshipPanel: React.FC<
  TuitionInstallmentScholarshipPanelProps
> = ({
  currentLang,
  viewerRole,
  actorName,
  linkedStudentId,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<'scholarships' | 'installments'>('scholarships');
  const [grants, setGrants] = useState<TuitionScholarshipGrant[]>(() => getStoredScholarships());
  const [plans, setPlans] = useState<TuitionInstallmentPlan[]>(() => getStoredInstallmentPlans());

  const students = useMemo(
    () => getStoredUsers().filter((u) => u.role === 'student'),
    []
  );

  // Admin grant form state
  const [grantStudentId, setGrantStudentId] = useState<string>(
    linkedStudentId || students[0]?.id || '151'
  );
  const [grantType, setGrantType] =
    useState<TuitionScholarshipGrant['grantType']>('sibling_discount');
  const [grantPercent, setGrantPercent] = useState<number>(10);
  const [grantReason, setGrantReason] = useState<string>('');
  const [applyToUnpaidBills, setApplyToUnpaidBills] = useState<boolean>(true);

  // Admin installment planner state
  const [planStudentId, setPlanStudentId] = useState<string>(
    linkedStudentId || students[0]?.id || '151'
  );
  const [planTitle, setPlanTitle] = useState<string>('2026/27 Academic Tuition Schedule');
  const [grossAnnualEtb, setGrossAnnualEtb] = useState<number>(24000);
  const [sliceCount, setSliceCount] = useState<2 | 3 | 4 | 8>(4);
  const [firstDueDate, setFirstDueDate] = useState<string>('2026-11-30');

  const visibleGrants = useMemo(() => {
    if (viewerRole === 'parent' && linkedStudentId) {
      return grants.filter((g) => g.studentId === linkedStudentId);
    }
    return grants;
  }, [grants, viewerRole, linkedStudentId]);

  const visiblePlans = useMemo(() => {
    if (viewerRole === 'parent' && linkedStudentId) {
      return plans.filter((p) => p.studentId === linkedStudentId);
    }
    return plans;
  }, [plans, viewerRole, linkedStudentId]);

  const selectedPlanBestDiscount = useMemo(() => {
    const active = grants.filter(
      (g) => g.studentId === planStudentId && g.status === 'active'
    );
    if (active.length === 0) return 0;
    return Math.min(100, Math.max(...active.map((g) => g.discountPercent)));
  }, [grants, planStudentId]);

  const previewNetPayable = useMemo(
    () => Math.max(0, Math.round(grossAnnualEtb * (1 - selectedPlanBestDiscount / 100))),
    [grossAnnualEtb, selectedPlanBestDiscount]
  );

  const summaryStats = useMemo(() => {
    const activeGrants = visibleGrants.filter((g) => g.status === 'active');
    const totalAnnualSaved = visiblePlans.reduce(
      (sum, p) => sum + Math.max(0, p.grossAnnualEtb - p.netPayableEtb),
      0
    );
    const totalPendingEtb = visiblePlans.reduce(
      (sum, p) =>
        sum +
        p.slices
          .filter((s) => s.status === 'pending')
          .reduce((a, b) => a + b.amountEtb, 0),
      0
    );
    return {
      activeGrantCount: activeGrants.length,
      planCount: visiblePlans.length,
      totalAnnualSaved,
      totalPendingEtb
    };
  }, [visibleGrants, visiblePlans]);

  const handleGrantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === grantStudentId);
    if (!stu) return;
    const result = createScholarshipGrant(
      {
        studentId: stu.id,
        studentName: stu.name,
        gradeLevel: stu.departmentOrGrade || 'Grade 7',
        grantType,
        discountPercent: grantPercent,
        reason:
          grantReason.trim() ||
          `${GRANT_TYPE_LABELS[grantType].en} (${grantPercent}% tuition waiver)`,
        approvedBy: actorName
      },
      applyToUnpaidBills
    );
    setGrants(result.grants);
    setGrantReason('');
    window.dispatchEvent(new CustomEvent('chilimo:data-updated', { detail: { key: 'scholarships' } }));
    const msg =
      result.updatedBillsCount > 0
        ? pickLang(
            currentLang,
            `Hir'inni %${grantPercent} ${stu.name}f kennamee waraqaa kaffaltii ${result.updatedBillsCount} irratti hojjeteera.`,
            `Granted ${grantPercent}% discount to ${stu.name} and updated ${result.updatedBillsCount} unpaid tuition bill(s).`,
            `ለ${stu.name} የ${grantPercent}% ቅናሽ ተሰጥቶ ${result.updatedBillsCount} ያልተከፈሉ ክፍያዎች ተስተካክለዋል።`
          )
        : pickLang(
            currentLang,
            `Hir'inni %${grantPercent} ${stu.name}f galmaa'eera.`,
            `Granted ${grantPercent}% tuition scholarship/discount to ${stu.name}.`,
            `ለ${stu.name} የ${grantPercent}% የትምህርት ቅናሽ ተመዝግቧል።`
          );
    onNotify?.(msg);
  };

  const handleRevokeGrant = (grantId: string) => {
    setGrants(revokeScholarshipGrant(grantId));
    onNotify?.(
      pickLang(
        currentLang,
        'Deeggarsi hir’inaa kun dhaabbateera.',
        'Scholarship grant marked as revoked.',
        'የቅናሽ ድጋፉ ተሰርዟል።'
      )
    );
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === planStudentId);
    if (!stu || grossAnnualEtb <= 0) return;
    const nextPlans = createInstallmentPlan({
      studentId: stu.id,
      studentName: stu.name,
      gradeLevel: stu.departmentOrGrade || 'Grade 7',
      planTitle:
        planTitle.trim() || `${sliceCount}-Installment Tuition Plan (${stu.name})`,
      grossAnnualEtb,
      discountPercent: selectedPlanBestDiscount,
      count: sliceCount,
      firstDueDate,
      createdBy: actorName
    });
    setPlans(nextPlans);
    window.dispatchEvent(new CustomEvent('chilimo:data-updated', { detail: { key: 'installments' } }));
    onNotify?.(
      pickLang(
        currentLang,
        `Sagantaan kaffaltii qoqqoodamaa (${sliceCount} marsaa) ${stu.name}f qophaa'eera.`,
        `Created ${sliceCount}-slice installment plan for ${stu.name} (${previewNetPayable.toLocaleString()} ETB net).`,
        `ለ${stu.name} በ${sliceCount} ክፍሎች የሚከፈል እቅድ ተፈጥሯል።`
      )
    );
  };

  const handleMarkSlicePaid = (planId: string, sliceNumber: number) => {
    const nextPlans = markInstallmentSlicePaid(planId, sliceNumber);
    setPlans(nextPlans);
    window.dispatchEvent(new CustomEvent('chilimo:data-updated', { detail: { key: 'installments' } }));
    onNotify?.(
      pickLang(
        currentLang,
        `Kaffaltiin marsaa #${sliceNumber} akka kaffalametti mirkanaa'eera.`,
        `Installment #${sliceNumber} recorded as paid.`,
        `ክፍያ #${sliceNumber} እንደተከፈለ ተመዝግቧል።`
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Segmented View Switch */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
            {subTab === 'scholarships' ? (
              <Award className="w-5 h-5 text-amber-600" />
            ) : (
              <CalendarClock className="w-5 h-5 text-emerald-700" />
            )}
            <span>
              {pickLang(
                currentLang,
                'Hir’ina Obbolaa, Iskoolaarshiippii & Kaffaltii Qoqqoodamaa',
                'Sibling Discounts, Scholarships & Installment Plans',
                'የወንድማማች ቅናሽ፣ ስኮላርሺፕ እና የክፍያ እቅድ'
              )}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {viewerRole === 'admin'
              ? pickLang(
                  currentLang,
                  'Hir’ina obbolaa/qabxii kennuun waraqaa kaffaltii irratti hojjechiisi, kaffaltii marsaadhaan qindeessi.',
                  'Grant sibling or merit waivers, auto-apply to unpaid tuition bills, and build multi-slice payment schedules.',
                  'የቅናሽ ድጋፎችን ይስጡ እና በየወሩ/በሩብ ዓመቱ የሚከፈሉ የክፍያ እቅዶችን ያዘጋጁ።'
                )
              : pickLang(
                  currentLang,
                  'Hir’ina kaffaltii fi gabatee marsaa kaffaltii barataa keessanii ilaalaa.',
                  'Review active tuition discounts, ETB savings, and upcoming installment due dates.',
                  'ንቁ የትምህርት ቅናሾችን እና የክፍያ መርሃ ግብሮችን ይመልከቱ።'
                )}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('scholarships')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'scholarships'
                ? 'bg-white text-[#0f1e36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            01. {pickLang(currentLang, 'Hir’ina & Iskoolaarshiippii', 'Sibling & Merit Grants', 'ቅናሽ እና ስኮላርሺፕ')} ({visibleGrants.filter((g) => g.status === 'active').length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('installments')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'installments'
                ? 'bg-white text-[#0f1e36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            02. {pickLang(currentLang, 'Kaffaltii Marsaa (Installments)', 'Installment Plans', 'የክፍያ መርሃ ግብር')} ({visiblePlans.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">
            {pickLang(currentLang, 'Hir’ina Hojjetan', 'Active Discounts', 'ንቁ ቅናሾች')}
          </div>
          <div className="text-2xl font-mono font-bold text-[#0f1e36] tabular-nums mt-1">
            {summaryStats.activeGrantCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">
            {pickLang(currentLang, 'Karoora Marsaa', 'Installment Plans', 'የክፍያ እቅዶች')}
          </div>
          <div className="text-2xl font-mono font-bold text-[#0f1e36] tabular-nums mt-1">
            {summaryStats.planCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-emerald-700 font-semibold">
            {pickLang(currentLang, 'Qusannaa Hir’inaa', 'Tuition Waived (ETB)', 'የተቀነሰ ገንዘብ')}
          </div>
          <div className="text-2xl font-mono font-bold text-emerald-700 tabular-nums mt-1">
            {summaryStats.totalAnnualSaved.toLocaleString()} ETB
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-amber-700 font-semibold">
            {pickLang(currentLang, 'Haftee Marsaa Eeggatu', 'Pending Installments', 'ቀሪ ክፍያ')}
          </div>
          <div className="text-2xl font-mono font-bold text-amber-700 tabular-nums mt-1">
            {summaryStats.totalPendingEtb.toLocaleString()} ETB
          </div>
        </div>
      </div>

      {/* SUB-TAB 1: SCHOLARSHIPS & SIBLING DISCOUNTS */}
      {subTab === 'scholarships' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {viewerRole === 'admin' && (
            <form
              onSubmit={handleGrantSubmit}
              className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4"
            >
              <h4 className="font-serif text-base font-bold text-[#0f1e36] flex items-center gap-2">
                <Percent className="w-4 h-4 text-amber-600" />
                <span>
                  {pickLang(
                    currentLang,
                    'Hir’ina ykn Iskoolaarshiippii Haaraa Kenni',
                    'Assign Sibling Discount or Scholarship',
                    'አዲስ የቅናሽ ወይም ስኮላርሺፕ ድጋፍ ይስጡ'
                  )}
                </span>
              </h4>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {pickLang(currentLang, 'Barataa Filadhu', 'Select Student', 'ተማሪ ይምረጡ')}
                </label>
                <select
                  value={grantStudentId}
                  onChange={(e) => setGrantStudentId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
                >
                  {students.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      #{stu.id} · {stu.name} ({stu.departmentOrGrade || 'Grade 7'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {pickLang(currentLang, 'Gosa Deeggarsaa', 'Grant Category', 'የድጋፍ አይነት')}
                  </label>
                  <select
                    value={grantType}
                    onChange={(e) =>
                      setGrantType(e.target.value as TuitionScholarshipGrant['grantType'])
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
                  >
                    <option value="sibling_discount">Sibling Discount</option>
                    <option value="merit_scholarship">Merit Scholarship</option>
                    <option value="need_based">Need-Based Aid</option>
                    <option value="staff_child">Staff Child Waiver</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {pickLang(currentLang, 'Dhibbeentaa Hir’inaa', 'Discount %', 'የቅናሽ መጠን (%)')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[10, 20, 25, 50, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setGrantPercent(pct)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold tabular-nums cursor-pointer border ${
                          grantPercent === pct
                            ? 'bg-[#0f1e36] text-white border-[#0f1e36]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {pickLang(currentLang, 'Sababa / Ibsa', 'Justification / Remarks', 'ምክንያት / ማብራሪያ')}
                </label>
                <input
                  type="text"
                  value={grantReason}
                  onChange={(e) => setGrantReason(e.target.value)}
                  placeholder="e.g., 2nd sibling in Grade 4 & Grade 7"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyToUnpaidBills}
                  onChange={(e) => setApplyToUnpaidBills(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  Apply discount automatically to unpaid tuition bills for this student
                </span>
              </label>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>
                  {pickLang(
                    currentLang,
                    `Hir'ina %${grantPercent} Mirkaneessi`,
                    `Grant ${grantPercent}% Tuition Discount`,
                    `የ${grantPercent}% ቅናሽ አጽድቅ`
                  )}
                </span>
              </button>
            </form>
          )}

          <div
            className={`${
              viewerRole === 'admin' ? 'lg:col-span-7' : 'lg:col-span-12'
            } bg-white rounded-xl border border-slate-200 overflow-hidden`}
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#0f1e36] flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-600" />
                <span>
                  {pickLang(
                    currentLang,
                    'Galmee Hir’inaa fi Iskoolaarshiippii',
                    'Active & Historical Tuition Grants',
                    'የቅናሽ እና ስኮላርሺፕ መዝገብ'
                  )}
                </span>
              </h4>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {visibleGrants.length} record(s)
              </span>
            </div>

            {visibleGrants.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No sibling discounts or scholarship grants recorded for this account yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleGrants.map((grant) => (
                  <div
                    key={grant.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/60"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#0f1e36]">
                          {grant.studentName}
                        </span>
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          #{grant.studentId} · {grant.gradeLevel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            grant.status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          {grant.status === 'active' ? 'ACTIVE' : 'REVOKED'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        <strong className="text-slate-800">
                          {currentLang === 'om'
                            ? GRANT_TYPE_LABELS[grant.grantType].om
                            : GRANT_TYPE_LABELS[grant.grantType].en}
                        </strong>{' '}
                        · {grant.reason}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {grant.id} · Approved by {grant.approvedBy} · {grant.createdAt}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-lg font-mono font-bold text-emerald-700 tabular-nums">
                          -{grant.discountPercent}%
                        </div>
                        <div className="text-[10px] text-slate-500 uppercase">Tuition Waiver</div>
                      </div>
                      {viewerRole === 'admin' && grant.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleRevokeGrant(grant.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-slate-600 flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: INSTALLMENT SCHEDULES */}
      {subTab === 'installments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {viewerRole === 'admin' && (
            <form
              onSubmit={handleCreatePlan}
              className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4"
            >
              <h4 className="font-serif text-base font-bold text-[#0f1e36] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-emerald-700" />
                <span>
                  {pickLang(
                    currentLang,
                    'Karoora Kaffaltii Marsaa Qopheessi',
                    'Build Tuition Installment Schedule',
                    'የክፍያ መርሃ ግብር ያዘጋጁ'
                  )}
                </span>
              </h4>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {pickLang(currentLang, 'Barataa Filadhu', 'Student', 'ተማሪ')}
                </label>
                <select
                  value={planStudentId}
                  onChange={(e) => setPlanStudentId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
                >
                  {students.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      #{stu.id} · {stu.name} ({stu.departmentOrGrade || 'Grade 7'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Plan Title
                </label>
                <input
                  type="text"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Annual Gross Tuition (ETB)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={grossAnnualEtb}
                    onChange={(e) => setGrossAnnualEtb(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold tabular-nums text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    First Due Date
                  </label>
                  <input
                    type="date"
                    value={firstDueDate}
                    onChange={(e) => setFirstDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Installment Split Cadence
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {([2, 3, 4, 8] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setSliceCount(cnt)}
                      className={`py-2 px-2 rounded-lg border text-xs font-mono font-bold tabular-nums cursor-pointer ${
                        sliceCount === cnt
                          ? 'bg-[#0f1e36] text-white border-[#0f1e36]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cnt}x Split
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Auto-Applied Scholarship / Sibling Waiver:</span>
                  <strong className="font-mono text-emerald-700 tabular-nums">
                    {selectedPlanBestDiscount}%
                  </strong>
                </div>
                <div className="flex justify-between text-slate-900 font-bold">
                  <span>Net Annual Payable:</span>
                  <strong className="font-mono tabular-nums">
                    {previewNetPayable.toLocaleString()} ETB
                  </strong>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Approx. Per Installment:</span>
                  <strong className="font-mono tabular-nums text-slate-800">
                    {Math.round(previewNetPayable / sliceCount).toLocaleString()} ETB / slice
                  </strong>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Generate {sliceCount}-Slice Installment Schedule</span>
              </button>
            </form>
          )}

          <div
            className={`${
              viewerRole === 'admin' ? 'lg:col-span-7' : 'lg:col-span-12'
            } space-y-4`}
          >
            {visiblePlans.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                No installment schedules configured yet.
              </div>
            ) : (
              visiblePlans.map((plan) => {
                const paidCount = plan.slices.filter((s) => s.status === 'paid').length;
                const paidEtb = plan.slices
                  .filter((s) => s.status === 'paid')
                  .reduce((acc, s) => acc + s.amountEtb, 0);
                return (
                  <div
                    key={plan.id}
                    className="bg-white rounded-xl border border-slate-200 overflow-hidden"
                  >
                    <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-serif text-base font-bold text-[#0f1e36]">
                            {plan.planTitle}
                          </h4>
                          {plan.discountPercent > 0 && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-mono font-bold tabular-nums">
                              -{plan.discountPercent}% Waiver
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {plan.studentName} (#{plan.studentId} · {plan.gradeLevel}) ·{' '}
                          <span className="font-mono tabular-nums">
                            {paidCount}/{plan.slices.length} paid
                          </span>
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-xs text-slate-500">
                          Gross {plan.grossAnnualEtb.toLocaleString()} ETB
                        </div>
                        <div className="text-base font-mono font-bold text-[#0f1e36]">
                          Net {plan.netPayableEtb.toLocaleString()} ETB
                        </div>
                        <div className="text-[11px] font-mono text-emerald-700">
                          Paid: {paidEtb.toLocaleString()} ETB
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-slate-500 bg-white">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Slice</th>
                            <th className="py-2.5 px-4 font-semibold">Due Date</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                            {viewerRole === 'admin' && (
                              <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {plan.slices.map((sl) => (
                            <tr key={sl.sliceNumber} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-4 font-semibold text-slate-900">
                                {sl.label}
                              </td>
                              <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                                {sl.dueDate}
                              </td>
                              <td className="py-2.5 px-4 font-mono font-bold tabular-nums text-slate-900 text-right">
                                {sl.amountEtb.toLocaleString()} ETB
                              </td>
                              <td className="py-2.5 px-4">
                                {sl.status === 'paid' ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Paid ({sl.paidDate})</span>
                                  </span>
                                ) : (
                                  <span className="text-amber-700 font-semibold">Pending</span>
                                )}
                              </td>
                              {viewerRole === 'admin' && (
                                <td className="py-2.5 px-4 text-right">
                                  {sl.status === 'pending' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleMarkSlicePaid(plan.id, sl.sliceNumber)}
                                      className="px-3 py-1 rounded-md bg-[#0f1e36] hover:bg-[#1a3156] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                    >
                                      Mark Paid
                                    </button>
                                  ) : (
                                    <span className="text-[11px] text-slate-400 font-mono">
                                      Settled
                                    </span>
                                  )}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
