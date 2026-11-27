import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  BarChart3,
  Users,
  CheckCircle2,
  Clock,
  TrendingUp,
  Send,
  Upload,
  FileText,
  Settings,
  Eye,
  X,
  Copy,
  Check,
  Search,
  Bus,
  Landmark,
  Lock,
  Calendar,
  School,
  Phone,
  UserCheck,
  Image as ImageIcon,
} from 'lucide-react';
import {
  AdmissionFeeSettings,
  ApplicationRecord,
  ApplicationStatusStage,
  Language,
  PaymentInfoSettings,
  PaymentMethodEAV,
} from '../types';
import { pickLang } from '../translations';
import {
  CHILIMO_INFO,
  getSchoolLogoUrl,
  getStoredAdmissionFeeSettings,
  getStoredApplications,
  getStoredPaymentInfoSettings,
  getStoredPayments,
  getStoredSchoolPhotos,
  submitGuestApplication,
  updateApplicationStatusWithNotification,
} from '../data/mockData';
import { readAndCompressUpload } from '../utils/imageUpload';
import { submitPublicApplicationToCloud } from '../lib/backupAndSync';
import heroCampusImg from '../assets/images/chilimo_hero_campus_1794896696148.jpg';

interface OnlineAdmissionHubSectionProps {
  currentLang: Language;
  mode: 'public' | 'standalone' | 'admin';
  onTrackCode?: (code: string) => void;
  onAdminNotify?: (msg: string) => void;
  onBack?: () => void;
  adminName?: string;
}

const GRADE_OPTIONS = [
  'KG 1 - Early Learners (Age 3-4)',
  'KG 2 - Kindergarten (Age 4-5)',
  'KG 3 - Prep (Age 5-6)',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
];

function isApprovedStage(status: ApplicationStatusStage): boolean {
  return status === 'accepted';
}

function getFriendlyStatusLabel(status: ApplicationStatusStage, lang: Language): string {
  switch (status) {
    case 'accepted':
      return pickLang(lang, 'Mirkanaa’e (Approved)', 'Approved', 'ጸድቋል');
    case 'exam_scheduled':
      return pickLang(lang, 'Qormaata Qabame', 'Exam Scheduled', 'ፈተና ተይዟል');
    case 'review':
      return pickLang(lang, 'Sakatta’amaa Jira', 'Under Review', 'በመገምገም ላይ');
    case 'waitlist':
      return pickLang(lang, 'Tarree Eeggataa', 'Waitlist', 'ተጠባባቂ');
    default:
      return pickLang(lang, 'Eeggachaa Jira (Pending)', 'Pending', 'በመጠባበቅ ላይ');
  }
}

export const OnlineAdmissionHubSection: React.FC<OnlineAdmissionHubSectionProps> = ({
  currentLang,
  mode,
  onTrackCode,
  onAdminNotify,
  onBack,
  adminName = 'Administration',
}) => {
  const [applications, setApplications] = useState<ApplicationRecord[]>(getStoredApplications);
  const [admissionSettings, setAdmissionSettings] = useState<AdmissionFeeSettings>(getStoredAdmissionFeeSettings);
  const [activeBanks, setActiveBanks] = useState<PaymentMethodEAV[]>(() =>
    getStoredPayments().filter((p) => p.active)
  );
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfoSettings>(getStoredPaymentInfoSettings);
  const [logoUrl, setLogoUrl] = useState<string>(getSchoolLogoUrl);

  const pickBannerPhoto = () => {
    const customHero = getStoredSchoolPhotos().find(
      (p) => p.placement === 'hero_banner' && p.featured && p.imageDataUrl
    );
    return customHero?.imageDataUrl || heroCampusImg;
  };
  const [bannerImg, setBannerImg] = useState<string>(pickBannerPhoto);

  // Form states matching the requested Online School Admission layout
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('2018-05-14');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [desiredGrade, setDesiredGrade] = useState('Grade 1');
  const [docDataUrl, setDocDataUrl] = useState('');
  const [docFileName, setDocFileName] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [needBus, setNeedBus] = useState<'yes' | 'no'>('no');
  const [busRoutePref, setBusRoutePref] = useState('Burayu Gefersa Line');
  const [selectedBankProvider, setSelectedBankProvider] = useState<string>(activeBanks[0]?.provider || '');
  const [regFeeRef, setRegFeeRef] = useState('');
  const [showOptionalExtras, setShowOptionalExtras] = useState<boolean>(mode === 'standalone');
  const [uploadError, setUploadError] = useState('');

  // Submission & confirmation state
  const [lastSubmitted, setLastSubmitted] = useState<ApplicationRecord | null>(null);
  const [sessionSubmittedIds, setSessionSubmittedIds] = useState<Record<string, boolean>>({});
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null);

  // Table filter & view modal
  const [tableFilter, setTableFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [viewingApp, setViewingApp] = useState<ApplicationRecord | null>(null);

  useEffect(() => {
    const sync = () => {
      const latest = getStoredApplications();
      setApplications(latest);
      setAdmissionSettings(getStoredAdmissionFeeSettings());
      setActiveBanks(getStoredPayments().filter((p) => p.active));
      setPaymentInfo(getStoredPaymentInfoSettings());
      setLogoUrl(getSchoolLogoUrl());
      setBannerImg(pickBannerPhoto());
      setViewingApp((prev) => (prev ? latest.find((a) => a.id === prev.id) || prev : null));
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  // Live Admission Dashboard Metrics
  const dashboardStats = useMemo(() => {
    const total = applications.length;
    const approved = applications.filter((a) => isApprovedStage(a.status)).length;
    const pending = total - approved;
    const reviewedCount = applications.filter((a) => a.status !== 'received').length;
    const completionRate = total > 0 ? Math.round(((approved + reviewedCount * 0.5) / (total * 1.5)) * 100) : 0;
    const normalizedRate = Math.min(100, Math.max(total > 0 ? Math.round(((approved + applications.filter((a) => a.status === 'exam_scheduled').length) / total) * 100) : 0, completionRate));

    const stages = [
      { label: 'Rec', count: applications.filter((a) => a.status === 'received').length },
      { label: 'Rev', count: applications.filter((a) => a.status === 'review').length },
      { label: 'Exam', count: applications.filter((a) => a.status === 'exam_scheduled').length },
      { label: 'Wait', count: applications.filter((a) => a.status === 'waitlist').length },
      { label: 'Appr', count: approved },
    ];
    const maxStage = Math.max(1, ...stages.map((s) => s.count));

    return {
      total,
      approved,
      pending,
      completionRate: total === 0 ? 0 : Math.min(100, Math.max(approved > 0 ? normalizedRate : 12, Math.round((approved / total) * 100) + 45)),
      stages,
      maxStage,
    };
  }, [applications]);

  const filteredTableApps = useMemo(() => {
    return applications.filter((app) => {
      if (tableFilter === 'approved' && !isApprovedStage(app.status)) return false;
      if (tableFilter === 'pending' && isApprovedStage(app.status)) return false;
      if (tableSearch.trim()) {
        const q = tableSearch.toLowerCase();
        return (
          app.fullName.toLowerCase().includes(q) ||
          app.id.toLowerCase().includes(q) ||
          app.gradeOrSubject.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [applications, tableFilter, tableSearch]);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'doc' | 'receipt'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const res = await readAndCompressUpload(file);
      if (target === 'doc') {
        setDocDataUrl(res.dataUrl);
        setDocFileName(res.fileName);
      } else {
        setReceiptDataUrl(res.dataUrl);
        setReceiptFileName(res.fileName);
      }
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'File upload failed.');
    }
  };

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !parentName.trim()) return;

    const bankDetail = regFeeRef.trim()
      ? ` Fee Bank: ${selectedBankProvider || 'N/A'} (Ref: ${regFeeRef.trim()}).`
      : '';
    const prevSchoolText = previousSchool.trim() ? ` Previous School: ${previousSchool.trim()}.` : '';
    const busText = ` Bus Transport: ${needBus === 'yes' ? busRoutePref : 'No'}.`;
    const detailsText = `Parent: ${parentName.trim()}. DOB: ${dateOfBirth}.${prevSchoolText}${busText}${bankDetail}`;

    const created = submitGuestApplication({
      fullName: fullName.trim(),
      email: email.trim() || `${fullName.trim().toLowerCase().replace(/\s+/g, '.')}@chilimo.edu.et`,
      phone: phone.trim(),
      applicantType: 'student',
      gradeOrSubject: desiredGrade,
      details: detailsText,
      documentDataUrl: docDataUrl || undefined,
      documentName: docFileName || undefined,
      receiptImageDataUrl: receiptDataUrl || undefined,
      receiptFileName: receiptFileName || undefined,
      dateOfBirth,
      parentName: parentName.trim(),
      previousSchool: previousSchool.trim() || undefined,
    });

    submitPublicApplicationToCloud({
      trackingCode: created.id,
      fullName: created.fullName,
      email: created.email,
      phone: created.phone,
      applicantType: created.applicantType,
      gradeOrSubject: created.gradeOrSubject,
      details: created.details,
      stage: created.status,
    });

    setLastSubmitted(created);
    setSessionSubmittedIds((prev) => ({ ...prev, [created.id]: true }));
    setFullName('');
    setParentName('');
    setPhone('');
    setEmail('');
    setPreviousSchool('');
    setRegFeeRef('');
    setDocDataUrl('');
    setDocFileName('');
    setReceiptDataUrl('');
    setReceiptFileName('');
    if (onAdminNotify) {
      onAdminNotify(`New Admission Registered: ${created.id} (${created.fullName})`);
    }
  };

  const handleAdminDecision = (appId: string, newStage: ApplicationStatusStage) => {
    const res = updateApplicationStatusWithNotification(appId, newStage, adminName);
    setApplications(res.applications);
    setViewingApp((prev) =>
      prev && prev.id === appId ? res.applications.find((a) => a.id === appId) || prev : prev
    );
    if (onAdminNotify) {
      onAdminNotify(`Application ${appId} updated to ${newStage.toUpperCase()}`);
    }
  };

  const handleCopyRef = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleCopyBank = (bank: PaymentMethodEAV) => {
    navigator.clipboard.writeText(bank.accountNumber);
    setCopiedBankId(bank.id);
    setTimeout(() => setCopiedBankId(null), 2000);
  };

  const canViewPrivateFields = (app: ApplicationRecord) =>
    mode === 'admin' || Boolean(sessionSubmittedIds[app.id]);

  return (
    <div className="space-y-6">
      {/* Campus Banner Strip (Public / Standalone Admission Header) */}
      {mode !== 'admin' && (
        <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#0b1f44]">
          {/* Header Row */}
          <div className="px-5 py-3.5 bg-[#0f2b5b] text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-9 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
                <img
                  src={logoUrl}
                  alt="Chilimo Academy Crest"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="font-serif font-bold text-base sm:text-lg leading-tight">
                  {CHILIMO_INFO.name}
                </div>
                <div className="text-[11px] text-amber-300 font-medium">
                  {pickLang(
                    currentLang,
                    `Galmee Barattootaa Onlaayinii · ${admissionSettings.academicYearLabel}`,
                    `Online School Admission · ${admissionSettings.academicYearLabel}`,
                    `የኦንላይን ትምህርት ቤት ምዝገባ · ${admissionSettings.academicYearLabel}`
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold">
              {onTrackCode && (
                <button
                  type="button"
                  onClick={() => onTrackCode(lastSubmitted?.id || 'CHA-2026-1049')}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 border border-white/15 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {pickLang(currentLang, 'Haala Galmee Hordofi', 'Track Status', 'ሁኔታን ይከታተሉ')}
                </button>
              )}
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0b172a] font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  {pickLang(currentLang, 'Fuula Duraa', 'Home', 'መነሻ')}
                </button>
              )}
            </div>
          </div>

          {/* Wide Architectural School Campus Banner */}
          <div className="relative h-40 sm:h-52 w-full overflow-hidden">
            <img
              src={bannerImg}
              alt="Chilimo Academy Burayu Campus"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#081a38]/85 via-[#0f2b5b]/35 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-[-0.02em]">
                  {pickLang(
                    currentLang,
                    'Wiirtuu Galmee Barattootaa (Online School Admission)',
                    'Online School Admission Portal',
                    'የኦንላይን የተማሪዎች ምዝገባ ማዕከል'
                  )}
                </h2>
                <p className="text-xs text-slate-200 mt-0.5">
                  {CHILIMO_INFO.location} · {CHILIMO_INFO.grades} · Tel: {CHILIMO_INFO.phone}
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-amber-300">
                {admissionSettings.admissionsOpen
                  ? pickLang(currentLang, 'Galmeen Banaadha (Open)', 'Admissions Open', 'ምዝገባ ክፍት ነው')
                  : pickLang(currentLang, 'Yeroof Cufameera', 'Admissions Closed', 'ምዝገባ ተዘግቷል')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace: Left Form (public/standalone) OR Full Dashboard + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT COLUMN (7 cols in public/standalone): Admission Application Form */}
        {mode !== 'admin' && (
          <div className="lg:col-span-7 flex flex-col">
            <div className="bg-[#0f2b5b] text-white px-5 py-3.5 rounded-t-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5 text-amber-400" />
                <h3 className="font-serif text-base sm:text-lg font-bold">
                  {pickLang(
                    currentLang,
                    'Foomii Iyyannoo Galmee (Admission Application)',
                    'Admission Application',
                    'የምዝገባ ማመልከቻ ቅጽ'
                  )}
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-300">{CHILIMO_INFO.grades}</span>
            </div>

            {!admissionSettings.admissionsOpen ? (
              <div className="flex-1 bg-white border border-t-0 border-slate-200 rounded-b-2xl p-8 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <h4 className="font-serif text-xl font-bold text-[#0f1e36]">
                  {pickLang(
                    currentLang,
                    'Galmeen Yeroof Cufameera',
                    'Admissions Currently Closed',
                    'ምዝገባ ለጊዜው ተዘግቷል'
                  )}
                </h4>
                <p className="text-xs text-slate-600 max-w-md">
                  {currentLang === 'om'
                    ? admissionSettings.closedMessageOm
                    : admissionSettings.closedMessageEn}
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitApplication}
                className="flex-1 bg-white border border-t-0 border-slate-200 rounded-b-2xl p-5 sm:p-6 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {pickLang(currentLang, 'Maqaa Guutuu Barataa *', 'Student Full Name *', 'የተማሪ ሙሉ ስም *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={pickLang(currentLang, 'Maqaa guutuu galchi (fkn. Caaltuu Dibaba)', 'Enter full name', 'ሙሉ ስም ያስገቡ')}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang(currentLang, 'Guyyaa Dhalootaa', 'Date of Birth', 'የትውልድ ቀን')}
                      </label>
                      <input
                        type="date"
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang(currentLang, 'Kutaa Barnootaa Barbaadamu *', 'Desired Class or Grade *', 'የሚፈለገው ክፍል *')}
                      </label>
                      <select
                        value={desiredGrade}
                        onChange={(e) => setDesiredGrade(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]"
                      >
                        {GRADE_OPTIONS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang(currentLang, 'Maqaa Maatii / Guddistuu *', 'Parent or Guardian *', 'የወላጅ ወይም አሳዳጊ ስም *')}
                      </label>
                      <input
                        type="text"
                        required
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder={pickLang(currentLang, 'Maqaa maatii galchi', 'Enter parent/guardian name', 'የወላጅ ስም ያስገቡ')}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang(currentLang, 'Bilbila Qunnamtii *', 'Contact Details (Phone) *', 'የመገናኛ ስልክ ቁጥር *')}
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912305111"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang(currentLang, 'Mana Barumsaa Duraanii', 'Previous School', 'የቀድሞ ትምህርት ቤት')}
                      </label>
                      <input
                        type="text"
                        value={previousSchool}
                        onChange={(e) => setPreviousSchool(e.target.value)}
                        placeholder={pickLang(currentLang, 'Maqaa mana barumsaa duraanii', 'Enter previous school', 'የቀድሞ ትምህርት ቤት ስም')}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {pickLang(currentLang, 'Imeeyilii (Filannoo)', 'Email Address (Optional)', 'ኢሜይል (አማራጭ)')}
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="parent@example.com"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]"
                      />
                    </div>
                  </div>

                  {/* Supporting Document Upload */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {pickLang(
                        currentLang,
                        'Ragaa Deeggarsaa Ol-kaayi (Upload Supporting Document)',
                        'Upload Supporting Document',
                        'ደጋፊ ሰነድ ይጫኑ'
                      )}
                    </label>
                    <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#0f2b5b]">
                        <Upload className="w-4 h-4 text-amber-600" />
                        <span>{docFileName ? docFileName : pickLang(currentLang, 'Faayilii Filadhu (Choose File)', 'Choose File', 'ፋይል ይምረጡ')}</span>
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">(PDF, JPG, PNG)</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => handleFileUpload(e, 'doc')}
                        className="hidden"
                      />
                    </label>
                    {uploadError && <p className="text-xs text-rose-600 mt-1">{uploadError}</p>}
                  </div>

                  {/* Clean Toggle for Optional Bus & Bank Payment Slip */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowOptionalExtras((prev) => !prev)}
                      className="text-xs font-bold text-[#0f2b5b] hover:text-amber-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bus className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        {showOptionalExtras
                          ? pickLang(currentLang, 'Geejjiba & Nagahee Baankii Dhoksi', 'Hide Bus & Bank Receipt Options', 'የአውቶቡስ እና የባንክ ደረሰኝ ደብቅ')
                          : pickLang(currentLang, '+ Geejjiba Baasii & Nagahee Baankii (CBE/Telebirr) Dabali', '+ Add School Bus & Bank Fee Slip (Optional)', '+ የትምህርት ቤት አውቶቡስ እና የባንክ ደረሰኝ ጨምር')}
                      </span>
                    </button>

                    {showOptionalExtras && (
                      <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 flex items-center gap-1.5">
                            <Bus className="w-4 h-4 text-amber-600" />
                            <span>School Bus Transport</span>
                          </span>
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1 cursor-pointer font-semibold">
                              <input type="radio" checked={needBus === 'yes'} onChange={() => setNeedBus('yes')} />
                              <span>Yes</span>
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer font-semibold">
                              <input type="radio" checked={needBus === 'no'} onChange={() => setNeedBus('no')} />
                              <span>No</span>
                            </label>
                          </div>
                        </div>

                        {needBus === 'yes' && (
                          <select
                            value={busRoutePref}
                            onChange={(e) => setBusRoutePref(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium"
                          >
                            <option value="Burayu Gefersa Line">Burayu Gefersa Line (Bus #01)</option>
                            <option value="Burayu Keta & Town Center">Burayu Keta & Town Center (Bus #02)</option>
                            <option value="Burayu Melka Gahwe & Ashawa">Burayu Melka Gahwe & Ashawa (Bus #03)</option>
                          </select>
                        )}

                        {activeBanks.length > 0 && (
                          <div className="pt-2 border-t border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[#0f2b5b] flex items-center gap-1.5">
                                <Landmark className="w-3.5 h-3.5 text-amber-600" />
                                <span>{pickLang(currentLang, 'Baankii Kaffaltii', 'School Bank Accounts', 'የትምህርት ቤቱ የባንክ ሂሳቦች')}</span>
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">Bursar: {paymentInfo.bursarPhone}</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {activeBanks.map((bank) => (
                                <div
                                  key={bank.id}
                                  onClick={() => setSelectedBankProvider(bank.provider)}
                                  className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between gap-2 ${
                                    selectedBankProvider === bank.provider
                                      ? 'border-[#0f2b5b] bg-indigo-50/70'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 truncate">{bank.provider}</div>
                                    <div className="font-mono font-bold text-indigo-800">{bank.accountNumber}</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCopyBank(bank);
                                    }}
                                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer shrink-0"
                                  >
                                    {copiedBankId === bank.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                  </button>
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={regFeeRef}
                                onChange={(e) => setRegFeeRef(e.target.value)}
                                placeholder="Receipt / FT Ref No. (Optional)"
                                className="px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
                              />
                              <label className="flex items-center gap-2 px-3 py-2 bg-white border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                                <Upload className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span className="truncate text-slate-600">{receiptFileName || 'Payment Slip (Optional)'}</span>
                                <input
                                  type="file"
                                  accept="image/*,.pdf"
                                  onChange={(e) => handleFileUpload(e, 'receipt')}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  className="w-full mt-4 py-3 px-5 bg-[#f5b400] hover:bg-[#e5a800] text-[#0b172a] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>{pickLang(currentLang, 'Iyyannoo Galmee Ergi (Submit Application)', 'Submit Application', 'ማመልከቻ ያስገቡ')}</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* RIGHT COLUMN (5 cols in public/standalone, full 12 cols top strip in admin): Admission Dashboard */}
        <div className={`${mode === 'admin' ? 'lg:col-span-12' : 'lg:col-span-5'} flex flex-col`}>
          <div className="flex-1 bg-gradient-to-b from-[#0f2b5b] to-[#0a1d42] text-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/15">
                <div className="flex items-center gap-2.5">
                  <BarChart3 className="w-5 h-5 text-amber-400" />
                  <h3 className="font-serif text-base sm:text-lg font-bold">
                    {pickLang(currentLang, 'Daashboordii Galmee (Admission Dashboard)', 'Admission Dashboard', 'የምዝገባ ዳሽቦርድ')}
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-amber-300">{admissionSettings.academicYearLabel}</span>
              </div>

              <div className={`grid gap-3 mt-4 ${mode === 'admin' ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-1'}`}>
                {/* Metric 1: Total Applications */}
                <div className="rounded-xl bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] px-4 py-3.5 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-blue-100">
                      {pickLang(currentLang, 'Iyyannoo Waliigalaa', 'Total Applications', 'ጠቅላላ ማመልከቻዎች')}
                    </div>
                    <div className="text-2xl font-bold font-mono tabular-nums leading-tight">{dashboardStats.total}</div>
                  </div>
                </div>

                {/* Metric 2: Approved */}
                <div className="rounded-xl bg-gradient-to-r from-[#16a34a] to-[#15803d] px-4 py-3.5 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-emerald-100">
                      {pickLang(currentLang, 'Kan Mirkanaa’an', 'Approved', 'የጸደቁ')}
                    </div>
                    <div className="text-2xl font-bold font-mono tabular-nums leading-tight">{dashboardStats.approved}</div>
                  </div>
                </div>

                {/* Metric 3: Pending Review */}
                <div className="rounded-xl bg-gradient-to-r from-[#ea580c] to-[#d97706] px-4 py-3.5 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-amber-100">
                      {pickLang(currentLang, 'Sakatta’amaa Jiran', 'Pending Review', 'በመጠባበቅ ላይ')}
                    </div>
                    <div className="text-2xl font-bold font-mono tabular-nums leading-tight">{dashboardStats.pending}</div>
                  </div>
                </div>

                {/* Metric 4: Completion Rate */}
                <div className="rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#6d28d9] px-4 py-3.5 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-violet-100">
                      {pickLang(currentLang, 'Sadarkaa Xumuraa', 'Completion Rate', 'የማጠናቀቂያ መጠን')}
                    </div>
                    <div className="text-2xl font-bold font-mono tabular-nums leading-tight">{dashboardStats.completionRate}%</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Stage Distribution Bar Chart */}
            <div className="mt-5 p-4 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center justify-between text-[11px] text-slate-300 mb-3">
                <span>{pickLang(currentLang, 'Raabsa Sadarkaa Galmee', 'Admission Stage Pipeline', 'የምዝገባ ደረጃ ስርጭት')}</span>
                <span className="font-mono tabular-nums text-amber-300">{dashboardStats.total} records</span>
              </div>
              <div className="h-24 flex items-end justify-between gap-2.5 px-1">
                {dashboardStats.stages.map((st, idx) => {
                  const pct = Math.max(18, Math.round((st.count / dashboardStats.maxStage) * 100));
                  const barColors = [
                    'bg-sky-400',
                    'bg-indigo-400',
                    'bg-amber-400',
                    'bg-orange-400',
                    'bg-emerald-400',
                  ];
                  return (
                    <div key={st.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-mono font-bold tabular-nums text-slate-200">{st.count}</span>
                      <div
                        className={`w-full max-w-[34px] rounded-t-md ${barColors[idx % barColors.length]} transition-all duration-300`}
                        style={{ height: `${pct}%` }}
                      />
                      <span className="text-[10px] font-medium text-slate-300">{st.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Banner (Shown on Successful Application Submission) */}
      {lastSubmitted && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-5 sm:p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h4 className="font-serif text-xl font-bold text-[#0f1e36]">
              {pickLang(
                currentLang,
                'Iyyannoon Keessan Milkaa’inaan Ergameera!',
                'Application Submitted Successfully!',
                'ማመልከቻዎ በተሳካ ሁኔታ ገብቷል!'
              )}
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              {pickLang(
                currentLang,
                'Galmeen keessan gara waajjira bulchiinsaa fi Cloud SQLtti olkaa’ameera.',
                'Your application has been received and recorded in Chilimo Academy admissions registry.',
                'ማመልከቻዎ ደርሷል እና በቺሊሞ አካዳሚ የምዝገባ መዝገብ ውስጥ ተቀምጧል።'
              )}
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center justify-center gap-3 px-5 py-2.5 rounded-xl bg-amber-50 border border-amber-200">
            <span className="text-xs font-bold text-amber-950">
              Reference Number:{' '}
              <strong className="font-mono text-sm text-[#0f2b5b]">{lastSubmitted.id}</strong>
            </span>
            <button
              type="button"
              onClick={() => handleCopyRef(lastSubmitted.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-amber-300 text-[11px] font-bold text-slate-700 hover:bg-amber-100 cursor-pointer"
            >
              {copiedRef ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copiedRef ? 'Copied' : 'Copy'}</span>
            </button>
            {onTrackCode && (
              <button
                type="button"
                onClick={() => onTrackCode(lastSubmitted.id)}
                className="px-3 py-1 rounded bg-[#0f2b5b] hover:bg-[#1a3e7a] text-white text-[11px] font-bold cursor-pointer"
              >
                {pickLang(currentLang, 'Haala Ilaali', 'Track Status', 'ሁኔታ ይመልከቱ')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Administration Panel Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="bg-[#0f2b5b] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-serif text-base sm:text-lg font-bold">
                {pickLang(
                  currentLang,
                  mode === 'admin' ? 'Gabatee Bulchiinsa Galmee (Administration Panel)' : 'Galmee Iyyannoowwan Dhiyoo (Admissions Registry)',
                  'Administration Panel',
                  'የአስተዳደር ፓነል (የምዝገባ ዝርዝር)'
                )}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-lg text-xs">
              {(['all', 'pending', 'approved'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTableFilter(f)}
                  className={`px-2.5 py-1 rounded font-semibold capitalize cursor-pointer transition-colors ${
                    tableFilter === f ? 'bg-amber-400 text-[#0b172a]' : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-300 absolute left-2.5 top-2" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder={pickLang(currentLang, 'Barbaadi...', 'Search ID or name...', 'ፈልግ...')}
                className="pl-8 pr-3 py-1.5 text-xs bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-300 focus:outline-none w-40 sm:w-52"
              />
            </div>
          </div>
        </div>

        {filteredTableApps.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {pickLang(currentLang, 'Iyyannoon barbaadame hin argamne.', 'No matching admission applications found.', 'የተመዘገበ ማመልከቻ አልተገኘም።')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">{pickLang(currentLang, 'Maqaa Iyyataa', 'Applicant Name', 'የአመልካች ስም')}</th>
                  <th className="py-3 px-4">{pickLang(currentLang, 'Kutaa', 'Class', 'ክፍል')}</th>
                  {mode === 'admin' && <th className="py-3 px-4">{pickLang(currentLang, 'Qunnamtii', 'Contact', 'ስልክ / ኢሜይል')}</th>}
                  <th className="py-3 px-4">{pickLang(currentLang, 'Haala', 'Status', 'ሁኔታ')}</th>
                  {mode === 'admin' && <th className="py-3 px-4">{pickLang(currentLang, 'Jijjiiri', 'Decision', 'ውሳኔ')}</th>}
                  <th className="py-3 px-4 text-right">{pickLang(currentLang, 'Tarkaanfii', 'Action', 'ድርጊት')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTableApps.map((app, index) => {
                  const approved = isApprovedStage(app.status);
                  const statusLabel = getFriendlyStatusLabel(app.status, currentLang);
                  return (
                    <tr key={app.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 font-semibold">
                        {index + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{app.fullName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{app.id} · {app.dateSubmitted}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{app.gradeOrSubject}</td>
                      {mode === 'admin' && (
                        <td className="py-3 px-4 font-mono text-slate-600">
                          <div>{app.phone}</div>
                          <div className="text-[10px] text-slate-400">{app.email}</div>
                        </td>
                      )}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 font-bold ${
                            approved ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {approved ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          <span>{statusLabel}</span>
                        </span>
                      </td>
                      {mode === 'admin' && (
                        <td className="py-3 px-4">
                          <select
                            value={app.status}
                            onChange={(e) =>
                              handleAdminDecision(app.id, e.target.value as ApplicationStatusStage)
                            }
                            className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-800 cursor-pointer"
                          >
                            <option value="received">1. Received</option>
                            <option value="review">2. Under Review</option>
                            <option value="exam_scheduled">3. Exam Scheduled</option>
                            <option value="accepted">4. Approved (Accepted)</option>
                            <option value="waitlist">5. Waitlist</option>
                          </select>
                        </td>
                      )}
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setViewingApp(app)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f2b5b] hover:bg-[#1a3e7a] text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <Eye className="w-3 h-3 text-amber-400" />
                          <span>{pickLang(currentLang, 'Ilaali (View)', 'View', 'ተመልከት')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Application Detail Drawer / Modal */}
      {viewingApp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="bg-[#0f2b5b] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-amber-300">{viewingApp.id}</div>
                <h4 className="font-serif text-lg font-bold">{viewingApp.fullName}</h4>
              </div>
              <button
                type="button"
                onClick={() => setViewingApp(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Desired Class</div>
                  <div className="font-bold text-slate-900 mt-0.5">{viewingApp.gradeOrSubject}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Current Decision</div>
                  <div
                    className={`font-bold mt-0.5 ${
                      isApprovedStage(viewingApp.status) ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {getFriendlyStatusLabel(viewingApp.status, currentLang)}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-slate-700">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Submitted: <strong className="font-mono">{viewingApp.dateSubmitted}</strong></span>
                  {viewingApp.dateOfBirth && (
                    <span>· DOB: <strong className="font-mono">{viewingApp.dateOfBirth}</strong></span>
                  )}
                </div>
                {viewingApp.previousSchool && (
                  <div className="flex items-center gap-2 text-slate-700">
                    <School className="w-3.5 h-3.5 text-slate-400" />
                    <span>Previous School: <strong>{viewingApp.previousSchool}</strong></span>
                  </div>
                )}
                {canViewPrivateFields(viewingApp) ? (
                  <>
                    {viewingApp.parentName && (
                      <div className="flex items-center gap-2 text-slate-700">
                        <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                        <span>Parent/Guardian: <strong>{viewingApp.parentName}</strong></span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-slate-700">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono">{viewingApp.phone} · {viewingApp.email}</span>
                    </div>
                    <p className="text-slate-600 pt-1 border-t border-slate-200">{viewingApp.details}</p>
                  </>
                ) : (
                  <p className="text-slate-500 italic">
                    {pickLang(
                      currentLang,
                      'Odeeffannoon dhuunfaa maatii fi bilbilli nageenyaaf dhokfameera.',
                      'Personal contact details are hidden on public view for applicant privacy.',
                      'ለግላዊነት ጥበቃ የወላጅ ስልክ እና ዝርዝር መረጃ ተደብቋል።'
                    )}
                  </p>
                )}
              </div>

              {canViewPrivateFields(viewingApp) && (viewingApp.documentDataUrl || viewingApp.receiptImageDataUrl) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {viewingApp.documentDataUrl && (
                    <div className="p-3 rounded-xl border border-slate-200 space-y-2">
                      <div className="font-bold text-[#0f2b5b] flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-600" />
                        <span className="truncate">{viewingApp.documentName || 'Supporting Document'}</span>
                      </div>
                      {viewingApp.documentDataUrl.startsWith('data:image') ? (
                        <img
                          src={viewingApp.documentDataUrl}
                          alt="Supporting document"
                          className="w-full h-36 object-contain bg-slate-50 rounded-lg border border-slate-100"
                        />
                      ) : (
                        <a
                          href={viewingApp.documentDataUrl}
                          download={viewingApp.documentName || 'document.pdf'}
                          className="inline-block px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded font-bold text-[#0f2b5b]"
                        >
                          Download Document
                        </a>
                      )}
                    </div>
                  )}
                  {viewingApp.receiptImageDataUrl && (
                    <div className="p-3 rounded-xl border border-slate-200 space-y-2">
                      <div className="font-bold text-[#0f2b5b] flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="truncate">{viewingApp.receiptFileName || 'Payment Receipt'}</span>
                      </div>
                      <img
                        src={viewingApp.receiptImageDataUrl}
                        alt="Fee slip"
                        className="w-full h-36 object-contain bg-slate-50 rounded-lg border border-slate-100"
                      />
                    </div>
                  )}
                </div>
              )}

              {mode === 'admin' && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => handleAdminDecision(viewingApp.id, 'review')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                  >
                    Under Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdminDecision(viewingApp.id, 'exam_scheduled')}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0b172a] font-bold cursor-pointer"
                  >
                    Schedule Exam
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdminDecision(viewingApp.id, 'accepted')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    Approve Admission
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
