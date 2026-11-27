import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Search,
  CheckCircle2,
  XCircle,
  Printer,
  PackageSearch,
  Upload,
  HandHelping,
} from 'lucide-react';
import { Language, LostFoundItem, StudentClearanceRecord, UserAccount } from '../types';
import {
  getStoredBills,
  getStoredLibraryLoans,
  getStoredLostFoundItems,
  getStoredStudentClearances,
  getStoredUsers,
  postLostFoundItem,
  updateLostFoundStatus,
  updateStudentClearance,
} from '../data/mockData';
import { readAndCompressUpload } from '../utils/imageUpload';

interface ClearanceAndLostFoundPanelProps {
  currentLang: Language;
  viewerRole: 'student' | 'parent' | 'teacher' | 'admin';
  actorId: string;
  actorName: string;
  defaultStudentId?: string;
  onNotify: (msg: string) => void;
}

export const ClearanceAndLostFoundPanel: React.FC<ClearanceAndLostFoundPanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  defaultStudentId,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'clearance' | 'lost_found'>('clearance');
  const [clearances, setClearances] = useState<StudentClearanceRecord[]>(getStoredStudentClearances);
  const [lostItems, setLostItems] = useState<LostFoundItem[]>(getStoredLostFoundItems);
  const [students] = useState<UserAccount[]>(() =>
    getStoredUsers().filter((u) => u.role === 'student')
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    defaultStudentId || students[0]?.id || '151'
  );
  const [remarksInput, setRemarksInput] = useState<string>('');

  // Lost & Found state
  const [lfSearch, setLfSearch] = useState<string>('');
  const [lfStatusFilter, setLfStatusFilter] = useState<'ALL' | LostFoundItem['status']>('ALL');
  const [showPostForm, setShowPostForm] = useState<boolean>(false);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<LostFoundItem['category']>('Uniform');
  const [locationFound, setLocationFound] = useState('');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');

  const pick = (om: string, en: string, am: string) =>
    currentLang === 'om' ? om : currentLang === 'am' ? am : en;

  useEffect(() => {
    const sync = () => {
      setClearances(getStoredStudentClearances());
      setLostItems(getStoredLostFoundItems());
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const canSignClearance = viewerRole === 'teacher' || viewerRole === 'admin';
  const effectiveStudentId = canSignClearance ? selectedStudentId : defaultStudentId || actorId;

  const activeStudent = useMemo(
    () => students.find((s) => s.id === effectiveStudentId) || students[0],
    [students, effectiveStudentId]
  );

  const activeClearance = useMemo(
    () => clearances.find((c) => c.studentId === effectiveStudentId),
    [clearances, effectiveStudentId]
  );

  const liveChecks = useMemo(() => {
    const unpaidBills = getStoredBills().filter(
      (b) => b.studentId === effectiveStudentId && b.status !== 'paid'
    );
    const activeLoans = getStoredLibraryLoans().filter(
      (l) => l.studentId === effectiveStudentId && l.status !== 'returned'
    );
    return {
      unpaidBillsCount: unpaidBills.length,
      unpaidBillsAmount: unpaidBills.reduce((s, b) => s + b.amount, 0),
      activeLoansCount: activeLoans.length,
    };
  }, [effectiveStudentId, clearances]);

  useEffect(() => {
    setRemarksInput(activeClearance?.remarks || '');
  }, [activeClearance?.id, activeClearance?.remarks]);

  const handleToggleDepartment = (
    field: 'libraryCleared' | 'financeCleared' | 'labSportsCleared' | 'homeroomCleared',
    value: boolean
  ) => {
    if (!activeStudent) return;
    const saved = updateStudentClearance(
      activeStudent.id,
      activeStudent.name,
      activeStudent.departmentOrGrade || 'Grade 7',
      { [field]: value, remarks: remarksInput || activeClearance?.remarks },
      actorName
    );
    setClearances(getStoredStudentClearances());
    onNotify(
      pick(
        `Qulqullinni ${saved.studentName} haaromfameera.`,
        `Clearance status updated for ${saved.studentName}.`,
        `የ${saved.studentName} ክሊራንስ ተዘምኗል።`
      )
    );
  };

  const handleSaveRemarks = () => {
    if (!activeStudent) return;
    updateStudentClearance(
      activeStudent.id,
      activeStudent.name,
      activeStudent.departmentOrGrade || 'Grade 7',
      { remarks: remarksInput },
      actorName
    );
    setClearances(getStoredStudentClearances());
    onNotify(pick('Yaadni qulqullinaa olkaa’ameera.', 'Clearance remarks saved.', 'አስተያየቱ ተቀምጧል።'));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const { dataUrl } = await readAndCompressUpload(file);
      setPhotoDataUrl(dataUrl);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const handlePostFound = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !locationFound.trim()) return;
    const created = postLostFoundItem({
      itemName,
      category,
      locationFound,
      description,
      photoDataUrl: photoDataUrl || undefined,
      postedBy: actorName,
    });
    setLostItems(getStoredLostFoundItems());
    setShowPostForm(false);
    setItemName('');
    setLocationFound('');
    setDescription('');
    setPhotoDataUrl('');
    onNotify(
      pick(
        `Meeshaan argame (${created.itemName}) gabatee irratti maxxanfameera.`,
        `Found item "${created.itemName}" posted with school-wide notice.`,
        `የተገኘ ዕቃ (${created.itemName}) ተለጥፏል።`
      )
    );
  };

  const handleLostStatusChange = (
    id: string,
    nextStatus: 'claim_requested' | 'returned',
    claimerName: string
  ) => {
    const updated = updateLostFoundStatus(id, nextStatus, actorId, claimerName);
    if (updated) {
      setLostItems(getStoredLostFoundItems());
      onNotify(
        nextStatus === 'claim_requested'
          ? pick(
              `Gaaffiin abbummaa meeshaa (${updated.itemName}) ergameera.`,
              `Claim request submitted for ${updated.itemName}. Visit Security Desk.`,
              `የባለቤትነት ጥያቄ ለ${updated.itemName} ቀርቧል።`
            )
          : pick(
              `Meeshaan (${updated.itemName}) abbaaf deebi’uun galmaa’eera.`,
              `Item "${updated.itemName}" marked as returned.`,
              `ዕቃው (${updated.itemName}) ለባለቤቱ መመለሱ ተመዝግቧል።`
            )
      );
    }
  };

  const filteredLost = useMemo(() => {
    const q = lfSearch.trim().toLowerCase();
    return lostItems.filter((item) => {
      if (lfStatusFilter !== 'ALL' && item.status !== lfStatusFilter) return false;
      if (!q) return true;
      return (
        item.itemName.toLowerCase().includes(q) ||
        item.locationFound.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [lostItems, lfSearch, lfStatusFilter]);

  const deptChecks = [
    {
      key: 'libraryCleared' as const,
      title: pick('Mana Kitaabaa (Library)', 'Library & Textbooks', 'ቤተ-መጻሕፍት'),
      cleared: activeClearance?.libraryCleared ?? liveChecks.activeLoansCount === 0,
      autoHint:
        liveChecks.activeLoansCount > 0
          ? `${liveChecks.activeLoansCount} ${pick('kitaaba hin deebine', 'active loan(s)', 'ያልተመለሰ መጽሐፍ')}`
          : pick('Kitaabni liqii hin jiru', 'No unreturned books', 'ያልተመለሰ መጽሐፍ የለም'),
    },
    {
      key: 'financeCleared' as const,
      title: pick('Kaffaltii & Bursar (Finance)', 'Finance & Tuition Bursar', 'ፋይናንስና ክፍያ'),
      cleared: activeClearance?.financeCleared ?? liveChecks.unpaidBillsCount === 0,
      autoHint:
        liveChecks.unpaidBillsCount > 0
          ? `${liveChecks.unpaidBillsAmount.toLocaleString()} ETB ${pick('hafeera', 'unpaid', 'ያልተከፈለ')}`
          : pick('Kaffaltiin hundi xumurameera', 'Zero unpaid bills', 'ክፍያው ተጠናቋል'),
    },
    {
      key: 'labSportsCleared' as const,
      title: pick('Laabii & Ispoortii', 'Science Lab & Sports Kit', 'ላብራቶሪና ስፖርት'),
      cleared: activeClearance?.labSportsCleared ?? false,
      autoHint: pick('Meeshaa laabii fi ispoortii mirkaneessi', 'Verify lab & PE equipment return', 'የላብራቶሪና ስፖርት ዕቃ ማረጋገጫ'),
    },
    {
      key: 'homeroomCleared' as const,
      title: pick('Barsiisaa Kutaa (Homeroom)', 'Homeroom Teacher Sign-off', 'የክፍል ኃላፊ መምህር'),
      cleared: activeClearance?.homeroomCleared ?? false,
      autoHint: pick('Mirkaneessa xumura waggaa', 'Final homeroom & desk inspection', 'የክፍልና የዓመት መጨረሻ ማረጋገጫ'),
    },
  ];

  const allFourCleared = deptChecks.every((d) => d.cleared);

  return (
    <div className="space-y-6">
      {/* Header + Sub-Tab Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0f1e36] text-amber-400 flex items-center justify-center shrink-0">
            {subTab === 'clearance' ? (
              <ClipboardCheck className="w-5 h-5" />
            ) : (
              <PackageSearch className="w-5 h-5" />
            )}
          </div>
          <div>
            <h3 className="font-serif text-xl font-bold text-[#0f1e36]">
              {pick(
                'Qulqullina Barataa & Waajjira Meeshaa Badde (Lost & Found)',
                'End-of-Year Student Clearance & Campus Lost-and-Found',
                'የተማሪ ክሊራንስ እና የጠፉና የተገኙ ዕቃዎች ቢሮ'
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {pick(
                'Mirkaneessa kaffaltii/kitaabaa kallattiin hordofi akkasumas meeshaalee mooraa keessatti argaman argadhu.',
                'Real-time clearance sign-off synced with Finance Bills & Library Loans, plus campus Lost & Found recovery desk.',
                'ከፋይናንስና ቤተ-መጻሕፍት ጋር የተገናኘ ክሊራንስ እና በግቢ ውስጥ የተገኙ ዕቃዎች መፈለጊያ።'
              )}
            </p>
          </div>
        </div>
        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start md:self-auto">
          <button
            onClick={() => setSubTab('clearance')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
              subTab === 'clearance' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {pick('Qulqullina (Clearance)', 'Student Clearance', 'ክሊራንስ')}
          </button>
          <button
            onClick={() => setSubTab('lost_found')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
              subTab === 'lost_found' ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {pick('Meeshaa Badde (Lost & Found)', 'Lost & Found Desk', 'የጠፉና የተገኙ')}
          </button>
        </div>
      </div>

      {subTab === 'clearance' ? (
        <div className="space-y-4">
          {/* Student Selector for Staff + Summary Banner */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              {canSignClearance ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-bold text-slate-500">
                    {pick('Barataa Filadhu:', 'Select Student:', 'ተማሪ ይምረጡ:')}
                  </label>
                  <select
                    value={effectiveStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {s.departmentOrGrade}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <h4 className="font-bold text-base text-[#0f1e36]">{activeStudent?.name}</h4>
                  <p className="text-xs text-slate-500">{activeStudent?.departmentOrGrade}</p>
                </div>
              )}
              <div className="text-xs text-slate-500">
                {pick('Bara Barnootaa:', 'Academic Year:', 'የትምህርት ዘመን:')}{' '}
                <span className="font-semibold text-slate-700">2025/2026 (2018 A.L.I)</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                  allFourCleared
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {allFourCleared
                  ? pick('Qulqullinni Guutameera (Cleared)', '100% Fully Cleared', 'ሙሉ በሙሉ ጸድቋል')
                  : pick('Kutaa Hafe Ni Jira', 'Clearance In Progress', 'በሂደት ላይ')}
              </div>
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0f1e36] flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{pick('Maxxansi', 'Print Slip', 'አትም')}</span>
              </button>
            </div>
          </div>

          {/* 4-Department Clearance Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {deptChecks.map((dept) => (
              <div
                key={dept.key}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    {dept.cleared ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    )}
                    <h5 className="font-bold text-sm text-[#0f1e36]">{dept.title}</h5>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 ml-7">{dept.autoHint}</p>
                </div>

                {canSignClearance ? (
                  <button
                    onClick={() => handleToggleDepartment(dept.key, !dept.cleared)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 transition ${
                      dept.cleared
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                    }`}
                  >
                    {dept.cleared ? pick('Mirkanaa’eera', 'Cleared', 'ጸድቋል') : pick('Mirkaneessi', 'Sign Off', 'አጽድቅ')}
                  </button>
                ) : (
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      dept.cleared ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {dept.cleared ? pick('Qulqullaa’e', 'Cleared', 'ጸድቋል') : pick('Eegaa Jira', 'Pending', 'በመጠባበቅ ላይ')}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Remarks Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                {pick('Yaada & Qajeelfama Xumuraa', 'Registrar / Homeroom Remarks', 'የመዝገብ ቤት አስተያየት')}
              </h5>
              {activeClearance && (
                <span className="text-[11px] text-slate-400">
                  {activeClearance.updatedBy} • {activeClearance.updatedAt}
                </span>
              )}
            </div>
            {canSignClearance ? (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  placeholder={pick('Yaada qulqullinaa barreessi...', 'Enter clearance note...', 'አስተያየት ያስገቡ...')}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <button
                  onClick={handleSaveRemarks}
                  className="px-4 py-2 rounded-xl bg-[#0f1e36] text-white text-xs font-bold cursor-pointer"
                >
                  {pick('Yaada Olkaa’i', 'Save Note', 'አስቀምጥ')}
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-700">
                {activeClearance?.remarks ||
                  pick(
                    'Qulqullinni kutaawwan hunda erga mirkanaa’ee booda waraqaa ragaa fudhachuu dandeessu.',
                    'Once all 4 departments sign off, your final report card & transfer certificate are cleared for issue.',
                    'አራቱም ክፍሎች ሲያጸድቁ የምስክር ወረቀት መውሰድ ይችላሉ።'
                  )}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Lost & Found Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={lfSearch}
                  onChange={(e) => setLfSearch(e.target.value)}
                  placeholder={pick('Meeshaa ykn bakka barbaadi...', 'Search item or campus location...', 'ዕቃ ወይም ቦታ ይፈልጉ...')}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <select
                value={lfStatusFilter}
                onChange={(e) => setLfStatusFilter(e.target.value as 'ALL' | LostFoundItem['status'])}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="ALL">{pick('Hunda', 'All Status', 'ሁሉም')}</option>
                <option value="unclaimed">{pick('Hin Fudhatamne', 'Unclaimed', 'ያልተወሰደ')}</option>
                <option value="claim_requested">{pick('Gaaffii Abbummaa', 'Claim Requested', 'የይገባኛል ጥያቄ')}</option>
                <option value="returned">{pick('Deebi’eera', 'Returned', 'ተመልሷል')}</option>
              </select>
            </div>
            {canSignClearance && (
              <button
                onClick={() => setShowPostForm((v) => !v)}
                className="px-4 py-2 rounded-xl bg-[#0f1e36] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {pick('+ Meeshaa Argame Galmeessi', '+ Log Found Item', '+ የተገኘ ዕቃ መዝግብ')}
              </button>
            )}
          </div>

          {/* Post Found Item Form (Staff/Admin) */}
          {canSignClearance && showPostForm && (
            <form onSubmit={handlePostFound} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h4 className="font-bold text-sm text-[#0f1e36]">
                {pick('Meeshaa Mooraa Keessatti Argame Maxxansi', 'Post Found Campus Item', 'በግቢ ውስጥ የተገኘ ዕቃ ይለጥፉ')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={pick('Maqaa meeshaa (fkn. Qamisii)', 'Item name', 'የዕቃው ስም')}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as LostFoundItem['category'])}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Uniform">Uniform</option>
                  <option value="Books & ID">Books &amp; ID</option>
                  <option value="Bottle / Lunchbox">Bottle / Lunchbox</option>
                  <option value="Electronics">Electronics</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  type="text"
                  required
                  value={locationFound}
                  onChange={(e) => setLocationFound(e.target.value)}
                  placeholder={pick('Bakka argame', 'Location found', 'የተገኘበት ቦታ')}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={pick('Ibsa dabalataa...', 'Condition or identifying details...', 'ተጨማሪ መግለጫ...')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#0f1e36]" />
                  <span>{pick('Suuraa fe’i (Dirqama miti)', 'Attach photo (Optional)', 'ፎቶ አያይዝ')}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {photoDataUrl && (
                  <img src={photoDataUrl} alt="Preview" className="h-10 w-10 rounded-lg object-cover border border-slate-200" />
                )}
                {uploadError && <span className="text-xs text-rose-600">{uploadError}</span>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPostForm(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    {pick('Dhiisi', 'Cancel', 'ሰርዝ')}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0f1e36] text-xs font-extrabold cursor-pointer"
                  >
                    {pick('Maxxansi', 'Publish Notice', 'ለጥፍ')}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Lost & Found Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLost.map((item) => (
              <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex gap-4">
                {item.photoDataUrl ? (
                  <img
                    src={item.photoDataUrl}
                    alt={item.itemName}
                    className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                    <PackageSearch className="w-7 h-7" />
                  </div>
                )}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-slate-400">
                        {item.id} • {item.category}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          item.status === 'returned'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'claim_requested'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.status === 'returned'
                          ? pick('Deebi’eera', 'Returned', 'ተመልሷል')
                          : item.status === 'claim_requested'
                          ? pick('Gaaffii Abbummaa', 'Claim Requested', 'ጥያቄ ቀርቧል')
                          : pick('Hin Fudhatamne', 'Unclaimed', 'ያልተወሰደ')}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-[#0f1e36] mt-1">{item.itemName}</h4>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {pick('Bakka:', 'Found:', 'ቦታ:')} {item.locationFound} ({item.dateFound})
                    </div>
                    {item.description && <p className="text-xs text-slate-600 mt-1">{item.description}</p>}
                    {item.claimedByName && (
                      <div className="text-[11px] text-amber-800 font-semibold mt-1">
                        {pick('Gaafataa:', 'Claimant:', 'ጠያቂ:')} {item.claimedByName}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {!canSignClearance && item.status === 'unclaimed' && (
                      <button
                        onClick={() => handleLostStatusChange(item.id, 'claim_requested', actorName)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0f1e36] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <HandHelping className="w-3.5 h-3.5 text-amber-400" />
                        <span>{pick('Kun Kan Kooti (Claim)', 'Request Claim', 'የኔ ነው (ጠይቅ)')}</span>
                      </button>
                    )}
                    {canSignClearance && item.status !== 'returned' && (
                      <button
                        onClick={() =>
                          handleLostStatusChange(
                            item.id,
                            'returned',
                            item.claimedByName || actorName
                          )
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{pick('Deebi’eera Jedhi', 'Mark Returned', 'መመለሱን አረጋግጥ')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
