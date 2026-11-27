import React, { useEffect, useState } from 'react';
import {
  Send,
  X,
  Paperclip,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Search,
  Copy,
  Check,
  MessageSquarePlus,
  Inbox
} from 'lucide-react';
import {
  AdminRequestCategory,
  DirectAdminRequest,
  Language,
  UserAccount
} from '../types';
import { pickLang } from '../translations';
import {
  createDirectAdminRequest,
  getStoredDirectAdminRequests,
  upsertDirectAdminRequestFromCloud
} from '../data/mockData';
import {
  fetchMyAdminRequestsFromCloud,
  lookupAdminRequestFromCloud,
  scheduleAutoCloudSync,
  submitAdminRequestToCloud
} from '../lib/backupAndSync';
import { readAndCompressUpload } from '../utils/imageUpload';

export interface ContactAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLang: Language;
  senderRole: UserAccount['role'] | 'guest';
  currentUser?: UserAccount | null;
  firebaseIdToken?: string | null;
  defaultCategory?: AdminRequestCategory;
  onSubmitted?: (req: DirectAdminRequest) => void;
}

export const ADMIN_REQUEST_CATEGORIES: Array<{
  id: AdminRequestCategory;
  labelOm: string;
  labelEn: string;
  labelAm: string;
}> = [
  {
    id: 'direct_complaint',
    labelOm: 'Ergaa Kallattii / Komii',
    labelEn: 'Direct Message / Complaint',
    labelAm: 'ቀጥተኛ መልዕክት / ቅሬታ'
  },
  {
    id: 'payment_receipt',
    labelOm: 'Kaffaltii / Nagahee Baankii',
    labelEn: 'Payment / Bank Receipt',
    labelAm: 'ክፍያ / የባንክ ደረሰኝ'
  },
  {
    id: 'new_admission',
    labelOm: 'Galmee Haaraa / Iyyannoo',
    labelEn: 'New Admission / Inquiry',
    labelAm: 'አዲስ ምዝገባ / ጥያቄ'
  },
  {
    id: 'password_reset',
    labelOm: 'Gaaffii Password Jijjiiruu',
    labelEn: 'Password Reset Request',
    labelAm: 'የይለፍ ቃል ለውጥ ጥያቄ'
  },
  {
    id: 'it_lab_repair',
    labelOm: 'Suphaa IT / Laabii & Meeshaa',
    labelEn: 'IT / Lab Repair & Support',
    labelAm: 'የአይቲ / ላብ ጥገና'
  },
  {
    id: 'ptm_meeting',
    labelOm: "Wal-ga'ii Maatii / PTM",
    labelEn: 'Parent-Teacher Meeting (PTM)',
    labelAm: 'የወላጅና መምህር ስብሰባ'
  }
];

export const ContactAdminModal: React.FC<ContactAdminModalProps> = ({
  isOpen,
  onClose,
  currentLang,
  senderRole,
  currentUser = null,
  firebaseIdToken = null,
  defaultCategory = 'direct_complaint',
  onSubmitted
}) => {
  const [activeTab, setActiveTab] = useState<'compose' | 'history'>('compose');
  const [category, setCategory] = useState<AdminRequestCategory>(defaultCategory);
  const [senderName, setSenderName] = useState<string>(currentUser?.name || '');
  const [senderPhone, setSenderPhone] = useState<string>(currentUser?.phone || '');
  const [senderEmail, setSenderEmail] = useState<string>(currentUser?.email || '');
  const [subject, setSubject] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [attachmentName, setAttachmentName] = useState<string>('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [createdReceipt, setCreatedReceipt] = useState<DirectAdminRequest | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const [myRequests, setMyRequests] = useState<DirectAdminRequest[]>([]);
  const [lookupCode, setLookupCode] = useState<string>('');
  const [lookupResult, setLookupResult] = useState<DirectAdminRequest | null>(null);
  const [lookupBusy, setLookupBusy] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string>('');

  const refreshMyRequests = () => {
    const all = getStoredDirectAdminRequests();
    if (currentUser) {
      setMyRequests(
        all.filter(
          (r) =>
            r.senderId === currentUser.id ||
            (currentUser.email && r.senderEmail?.toLowerCase() === currentUser.email.toLowerCase())
        )
      );
    } else {
      setMyRequests(all.filter((r) => r.senderRole === 'guest'));
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setCategory(defaultCategory);
    if (currentUser) {
      setSenderName(currentUser.name);
      setSenderPhone(currentUser.phone || '');
      setSenderEmail(currentUser.email || '');
    }
    refreshMyRequests();

    if (firebaseIdToken) {
      fetchMyAdminRequestsFromCloud(firebaseIdToken).then((cloudRows) => {
        if (cloudRows.length > 0) {
          cloudRows.forEach((row) => upsertDirectAdminRequestFromCloud(row));
          refreshMyRequests();
        }
      });
    }
  }, [isOpen, currentUser?.id, firebaseIdToken, defaultCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const onUpdate = () => refreshMyRequests();
    window.addEventListener('chilimo:data-updated', onUpdate);
    window.addEventListener('chilimo:notification', onUpdate);
    return () => {
      window.removeEventListener('chilimo:data-updated', onUpdate);
      window.removeEventListener('chilimo:notification', onUpdate);
    };
  }, [isOpen, currentUser?.id]);

  if (!isOpen) return null;

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    try {
      const res = await readAndCompressUpload(file);
      setAttachmentDataUrl(res.dataUrl);
      setAttachmentName(res.fileName);
    } catch (err: any) {
      setUploadError(err?.message || 'File could not be attached.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !subject.trim() || !message.trim()) return;
    setSubmitting(true);

    const created = createDirectAdminRequest({
      senderRole,
      senderId: currentUser?.id || 'guest',
      senderName: senderName.trim(),
      senderPhone: senderPhone.trim() || undefined,
      senderEmail: senderEmail.trim() || undefined,
      category,
      subject: subject.trim(),
      message: message.trim(),
      attachmentName: attachmentName || undefined,
      attachmentDataUrl: attachmentDataUrl || undefined
    });

    const synced = await submitAdminRequestToCloud(created);
    if (synced) {
      upsertDirectAdminRequestFromCloud({ ...created, cloudSynced: true });
    }
    scheduleAutoCloudSync(250);

    setCreatedReceipt({ ...created, cloudSynced: synced });
    setSubject('');
    setMessage('');
    setAttachmentName('');
    setAttachmentDataUrl('');
    refreshMyRequests();
    setSubmitting(false);
    onSubmitted?.(created);
  };

  const handleLookupCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setLookupBusy(true);
    setLookupError('');
    const cloudHit = await lookupAdminRequestFromCloud(lookupCode);
    if (cloudHit) {
      upsertDirectAdminRequestFromCloud(cloudHit);
      setLookupResult(cloudHit);
      refreshMyRequests();
    } else {
      const localHit = getStoredDirectAdminRequests().find(
        (r) => r.requestCode.toUpperCase() === lookupCode.trim().toUpperCase()
      );
      if (localHit) {
        setLookupResult(localHit);
      } else {
        setLookupResult(null);
        setLookupError(
          pickLang(
            currentLang,
            'Koodiin kun hin argamne. Maaloo REQ-... sirrii galchaa.',
            'Tracking code not found. Please check your REQ code.',
            'ይህ መከታተያ ቁጥር አልተገኘም።'
          )
        );
      }
    }
    setLookupBusy(false);
  };

  const statusBadge = (st: DirectAdminRequest['status']) => {
    if (st === 'approved') {
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (st === 'rejected') {
      return 'bg-rose-100 text-rose-800 border-rose-200';
    }
    if (st === 'replied') {
      return 'bg-sky-100 text-sky-800 border-sky-200';
    }
    return 'bg-amber-100 text-amber-900 border-amber-200';
  };

  const categoryLabel = (cat: AdminRequestCategory) => {
    const found = ADMIN_REQUEST_CATEGORIES.find((c) => c.id === cat);
    if (!found) return cat;
    return pickLang(currentLang, found.labelOm, found.labelEn, found.labelAm);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden my-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#0b172a] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-white leading-tight">
                {pickLang(
                  currentLang,
                  'Admin Qunnami (Gara Bulchiinsaatti Ergi)',
                  'Contact Admin (Send Directly to Admin)',
                  'አስተዳደሩን ያግኙ (ወደ ዳሽቦርድ ላክ)'
                )}
              </h3>
              <p className="text-xs text-amber-300 font-medium">
                {pickLang(
                  currentLang,
                  'Ergaa, komii, nagahee ykn gaaffii kallattiin gara Admin Dashboard & Cloud SQL ergi.',
                  'Requests route directly to the Central Admin Inbox with Cloud SQL two-way replies.',
                  'መልዕክትዎ ወደ አስተዳደር ዳሽቦርድ በቀጥታ ይደርሳል።'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-6 pt-3 pb-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('compose')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'compose'
                ? 'bg-[#0b172a] text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Send className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {pickLang(currentLang, 'Ergaa Haaraa Ergi', 'Send New Request', 'አዲስ መልዕክት ላክ')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('history');
              refreshMyRequests();
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'history'
                ? 'bg-[#0b172a] text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Inbox className="w-3.5 h-3.5 text-amber-500" />
            <span>
              {pickLang(
                currentLang,
                'Ergaa Koo & Deebii Admin',
                'My Requests & Admin Replies',
                'የእኔ ጥያቄዎች እና መልሶች'
              )}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] tabular-nums">
              {myRequests.length}
            </span>
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {activeTab === 'compose' ? (
            <>
              {createdReceipt && (
                <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {pickLang(
                        currentLang,
                        "Ergaan keessan gara Admin Dashboard & Cloud SQL ergameera!",
                        'Your request was delivered to Central Admin Inbox & Cloud SQL!',
                        'መልዕክትዎ ወደ አስተዳደር ተልኳል!'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(createdReceipt.requestCode);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-emerald-300 rounded font-mono font-bold text-emerald-900 cursor-pointer"
                    >
                      <span>{createdReceipt.requestCode}</span>
                      {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                  <p className="text-emerald-800">
                    {pickLang(
                      currentLang,
                      'Koodii kana (REQ-...) olkaawwadhaa; Admin yeroo deebii kennu Notification Center fi asitti ni argattu.',
                      'Save this code to check Admin replies anytime in Notification Center or My Requests.',
                      'መልሱን ለመከታተል ይህን ኮድ ያስቀምጡ።'
                    )}
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {pickLang(
                      currentLang,
                      'Gosa Dhimmaa (Request Category) *',
                      'Request Category *',
                      'የጉዳይ አይነት *'
                    )}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AdminRequestCategory)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  >
                    {ADMIN_REQUEST_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickLang(currentLang, c.labelOm, c.labelEn, c.labelAm)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {pickLang(currentLang, 'Maqaa Guutuu *', 'Full Name *', 'ሙሉ ስም *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="fkn. Abebe Bikila"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {pickLang(currentLang, 'Lakk. Bilbilaa', 'Phone Number', 'ስልክ ቁጥር')}
                    </label>
                    <input
                      type="text"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="0912305111"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {pickLang(currentLang, 'Imeelii (Email)', 'Email (Optional)', 'ኢሜይል')}
                    </label>
                    <input
                      type="email"
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      placeholder="name@chilimo.edu.et"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang(currentLang, 'Mata-duree Dhimmaa *', 'Subject *', 'ርዕስ *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={pickLang(
                      currentLang,
                      'fkn. Mirkaneessa nagahee kaffaltii ykn komii geejjibaa',
                      'e.g. Receipt approval or classroom equipment request',
                      'ምሳሌ፡ የክፍያ ደረሰኝ ማረጋገጫ'
                    )}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {pickLang(currentLang, 'Bal’ina Ergaa Keessanii *', 'Detailed Message *', 'ዝርዝር መልዕክት *')}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={pickLang(
                      currentLang,
                      'Ergaa, gaaffii ykn komii keessan ifatti barreessaa...',
                      'Write your message, question, payment reference, or issue details...',
                      'መልዕክትዎን ወይም ጥያቄዎን በዝርዝር ይጻፉ...'
                    )}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden"
                  />
                </div>

                {/* Image / PDF Attachment */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    {pickLang(
                      currentLang,
                      'Suuraa / Faayila Maxxansi (Optional · Max 300 KB)',
                      'Attach Photo, Slip or PDF (Optional · Under 300 KB)',
                      'ፎቶ ወይም ፋይል ያያይዙ (አማራጭ)'
                    )}
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-lg cursor-pointer text-xs text-slate-700">
                    <span className="inline-flex items-center gap-2 truncate">
                      <Paperclip className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="truncate font-medium">
                        {attachmentName ||
                          pickLang(
                            currentLang,
                            'Suuraa nagahee, id ykn ragaa filadhu (JPG/PNG/PDF)',
                            'Choose image receipt or PDF document',
                            'ደረሰኝ ወይም ሰነድ ይምረጡ'
                          )}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleAttach}
                      className="hidden"
                    />
                  </label>
                  {uploadError && <p className="text-[11px] text-rose-600 font-semibold">{uploadError}</p>}
                  {attachmentDataUrl && (
                    <div className="inline-flex items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded-lg">
                      {attachmentDataUrl.startsWith('data:image/') ? (
                        <img
                          src={attachmentDataUrl}
                          alt={attachmentName}
                          className="h-12 w-12 object-cover rounded border border-slate-200"
                        />
                      ) : (
                        <span className="text-[11px] font-mono text-slate-700 px-2">{attachmentName}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentDataUrl('');
                          setAttachmentName('');
                        }}
                        className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                        title="Remove attachment"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      {pickLang(
                        currentLang,
                        'Kallattiin gara Admin & Cloud SQL ergama',
                        'Synced to Admin Inbox & Cloud SQL',
                        'በቀጥታ ወደ አስተዳደር ይላካል'
                      )}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      {pickLang(currentLang, 'Cufi', 'Close', 'ዝጋ')}
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 bg-[#0b172a] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {submitting
                          ? pickLang(currentLang, 'Ergaa jira...', 'Sending...', 'በመላክ ላይ...')
                          : pickLang(currentLang, 'Gara Admin Ergi', 'Send to Admin', 'ወደ አስተዳደር ላክ')}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            </>
          ) : (
            <div className="space-y-4">
              {/* Guest / User Cloud SQL Lookup by REQ Code */}
              <form onSubmit={handleLookupCode} className="flex gap-2">
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="Koodii hordoffii (fkn. REQ-2026-100421)"
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono uppercase text-slate-900"
                />
                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="px-4 py-2 bg-[#0b172a] hover:bg-slate-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5 text-amber-400" />
                  <span>{pickLang(currentLang, 'Deebii Ilaali', 'Check Reply', 'መልስ አረጋግጥ')}</span>
                </button>
              </form>

              {lookupError && <p className="text-xs text-rose-600 font-semibold">{lookupError}</p>}

              {lookupResult && (
                <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/70 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="font-mono text-[#0b172a]">{lookupResult.requestCode}</strong>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${statusBadge(lookupResult.status)}`}>
                      {lookupResult.status}
                    </span>
                  </div>
                  <div className="font-bold text-slate-900">{lookupResult.subject}</div>
                  <p className="text-slate-700">{lookupResult.message}</p>
                  {lookupResult.adminReply ? (
                    <div className="p-3 rounded-lg bg-white border border-emerald-200 text-slate-800">
                      <div className="text-[11px] font-bold text-emerald-800 mb-0.5">
                        Deebii Admin ({lookupResult.repliedBy || 'Administration'}):
                      </div>
                      <p>{lookupResult.adminReply}</p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-900 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Deebii bulchiinsaa eeggachaa jira...
                    </p>
                  )}
                </div>
              )}

              {/* My Requests History List */}
              {myRequests.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  {pickLang(
                    currentLang,
                    'Ammatti ergaan ergame hin jiru.',
                    'No requests sent yet from this account.',
                    'እስካሁን የተላከ መልዕክት የለም።'
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {myRequests.map((req) => (
                    <div
                      key={req.requestCode}
                      className="p-4 rounded-xl border border-slate-200 bg-white space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#0b172a]">{req.requestCode}</span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            · {categoryLabel(req.category)}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${statusBadge(req.status)}`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm">{req.subject}</h4>
                      <p className="text-slate-600">{req.message}</p>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {req.createdAt} {req.attachmentName ? `· Attachment: ${req.attachmentName}` : ''}
                      </div>

                      {req.adminReply && (
                        <div className="mt-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                          <div className="text-[11px] font-bold text-emerald-900 mb-0.5">
                            Deebii Bulchiinsaa ({req.repliedBy || 'Admin'}) · {req.repliedAt || ''}
                          </div>
                          <p className="text-emerald-950 leading-relaxed">{req.adminReply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
