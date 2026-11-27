import React, { useEffect, useMemo, useState } from 'react';
import {
  Inbox,
  Search,
  Send,
  CheckCircle2,
  XCircle,
  MessageSquareReply,
  Paperclip,
  RefreshCw,
  Clock,
  Cloud
} from 'lucide-react';
import {
  AdminRequestCategory,
  Language,
  UnifiedAdminInboxItem,
  UserAccount
} from '../types';
import { pickLang } from '../translations';
import {
  getUnifiedAdminInboxItems,
  resolveUnifiedAdminInboxItem,
  upsertDirectAdminRequestFromCloud
} from '../data/mockData';
import {
  fetchAllAdminRequestsFromCloud,
  scheduleAutoCloudSync,
  sendAdminReplyToCloud
} from '../lib/backupAndSync';
import { ADMIN_REQUEST_CATEGORIES } from './ContactAdminModal';

interface AdminCentralInboxPanelProps {
  currentLang: Language;
  currentAdmin: UserAccount;
  firebaseIdToken?: string | null;
  onPreviewAttachment?: (att: { title: string; dataUrl: string; fileName?: string }) => void;
  onNotify?: (msg: string) => void;
}

export const AdminCentralInboxPanel: React.FC<AdminCentralInboxPanelProps> = ({
  currentLang,
  currentAdmin,
  firebaseIdToken = null,
  onPreviewAttachment,
  onNotify
}) => {
  const [items, setItems] = useState<UnifiedAdminInboxItem[]>(getUnifiedAdminInboxItems);
  const [categoryFilter, setCategoryFilter] = useState<'all' | AdminRequestCategory>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'parent' | 'teacher' | 'guest'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeReplyItemId, setActiveReplyItemId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState<string>('');
  const [syncingCloud, setSyncingCloud] = useState<boolean>(false);

  const reloadInbox = () => {
    setItems(getUnifiedAdminInboxItems());
  };

  const syncFromCloud = async () => {
    if (!firebaseIdToken) {
      reloadInbox();
      return;
    }
    setSyncingCloud(true);
    try {
      const cloudRows = await fetchAllAdminRequestsFromCloud(firebaseIdToken);
      cloudRows.forEach((row) => upsertDirectAdminRequestFromCloud(row));
      reloadInbox();
    } finally {
      setSyncingCloud(false);
    }
  };

  useEffect(() => {
    syncFromCloud();
  }, [firebaseIdToken]);

  useEffect(() => {
    const onUpdate = () => reloadInbox();
    window.addEventListener('chilimo:data-updated', onUpdate);
    window.addEventListener('chilimo:notification', onUpdate);
    return () => {
      window.removeEventListener('chilimo:data-updated', onUpdate);
      window.removeEventListener('chilimo:notification', onUpdate);
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    for (const c of ADMIN_REQUEST_CATEGORIES) counts[c.id] = 0;
    for (const it of items) {
      counts[it.category] = (counts[it.category] || 0) + 1;
    }
    return counts;
  }, [items]);

  const pendingTotal = useMemo(
    () => items.filter((i) => i.status === 'pending').length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (roleFilter !== 'all' && item.senderRole !== roleFilter) return false;
      if (statusFilter === 'pending' && item.status !== 'pending') return false;
      if (statusFilter === 'resolved' && item.status === 'pending') return false;
      if (q) {
        const hay = `${item.senderName} ${item.subject} ${item.message} ${item.rawRefId} ${item.senderPhone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, roleFilter, statusFilter, searchQuery]);

  const handleDispatchReply = async (
    item: UnifiedAdminInboxItem,
    action: 'replied' | 'approved' | 'rejected'
  ) => {
    const replyText =
      replyDraft.trim() ||
      (action === 'approved'
        ? pickLang(
            currentLang,
            'Gaaffiin keessan milkaa’inaan mirkanaa’eera.',
            'Your request has been approved by administration.',
            'ጥያቄዎ በአስተዳደር ጸድቋል።'
          )
        : action === 'rejected'
        ? pickLang(
            currentLang,
            'Dhiifama, gaaffiin kun yeroo ammaa hin mirkanoofne.',
            'Sorry, this request could not be approved at this time.',
            'ይቅርታ ይህ ጥያቄ አልጸደቀም።'
          )
        : pickLang(
            currentLang,
            'Ergaan keessan ilaalamee deebiin ergameera.',
            'Administration has reviewed and replied to your request.',
            'መልዕክትዎ ታይቶ ምላሽ ተሰጥቷል።'
          ));

    const res = resolveUnifiedAdminInboxItem({
      item,
      action,
      replyText,
      adminName: currentAdmin.name
    });

    if (item.sourceKind === 'direct_request' && firebaseIdToken) {
      await sendAdminReplyToCloud({
        idToken: firebaseIdToken,
        requestCode: item.rawRefId,
        status: action,
        adminReply: replyText
      });
    }

    scheduleAutoCloudSync(250);
    setActiveReplyItemId(null);
    setReplyDraft('');
    reloadInbox();
    onNotify?.(res.statusText);
  };

  const roleBadgeClass = (role: UnifiedAdminInboxItem['senderRole']) => {
    if (role === 'student') return 'bg-sky-50 text-sky-800 border-sky-200';
    if (role === 'parent') return 'bg-purple-50 text-purple-800 border-purple-200';
    if (role === 'teacher') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (role === 'admin' || role === 'employee') return 'bg-slate-100 text-slate-800 border-slate-300';
    return 'bg-amber-50 text-amber-900 border-amber-200';
  };

  const statusBadgeClass = (status: UnifiedAdminInboxItem['status']) => {
    if (status === 'approved') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (status === 'rejected') return 'bg-rose-100 text-rose-800 border-rose-200';
    if (status === 'replied') return 'bg-sky-100 text-sky-800 border-sky-200';
    return 'bg-amber-100 text-amber-900 border-amber-200';
  };

  const categoryTitle = (cat: AdminRequestCategory) => {
    const found = ADMIN_REQUEST_CATEGORIES.find((c) => c.id === cat);
    return found ? pickLang(currentLang, found.labelOm, found.labelEn, found.labelAm) : cat;
  };

  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0b172a] text-amber-400 flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0b172a]">
                All User Requests &amp; Messages (Central Admin Inbox)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {pickLang(
                  currentLang,
                  'Ergaa, komii, kaffaltii, galmee, gaaffii password, IT/Laabii fi PTM barattoota, maatii, barsiisota fi keessummootaa hunda iddoo tokkotti hoggani.',
                  'Unified two-way hub for Student, Parent, Teacher, and Guest requests with Cloud SQL synchronization.',
                  'ሁሉም የተማሪዎች፣ ወላጆች፣ መምህራን እና እንግዶች ጥያቄዎች በአንድ ቦታ።'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold tabular-nums">
              {pendingTotal} {pickLang(currentLang, 'Deebii Eegaa Jira', 'Pending', 'በመጠባበቅ ላይ')}
            </span>
            <button
              type="button"
              onClick={syncFromCloud}
              disabled={syncingCloud}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
              <span>Cloud SQL Sync</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[#0b172a] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>{pickLang(currentLang, 'Hunda (All)', 'All Requests', 'ሁሉም')}</span>
            <span className="font-mono text-[10px] opacity-80 tabular-nums">{categoryCounts.all || 0}</span>
          </button>

          {ADMIN_REQUEST_CATEGORIES.map((c) => {
            const active = categoryFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0b172a] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{pickLang(currentLang, c.labelOm, c.labelEn, c.labelAm)}</span>
                <span className="font-mono text-[10px] opacity-80 tabular-nums">{categoryCounts[c.id] || 0}</span>
              </button>
            );
          })}
        </div>

        {/* Role, Status & Search Filters */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickLang(
                currentLang,
                'Maqaa, mata-duree, lakkoofsa bilbilaa ykn koodii REQ barbaadi...',
                'Search sender, subject, phone, or tracking code...',
                'በስም፣ በርዕስ ወይም በመከታተያ ቁጥር ይፈልጉ...'
              )}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-hidden"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
            >
              <option value="all">{pickLang(currentLang, 'Fayyadamaa Hunda', 'All Roles', 'ሁሉም ተጠቃሚዎች')}</option>
              <option value="student">{pickLang(currentLang, 'Barattoota (Student)', 'Students', 'ተማሪዎች')}</option>
              <option value="parent">{pickLang(currentLang, 'Maatii (Parent)', 'Parents', 'ወላጆች')}</option>
              <option value="teacher">{pickLang(currentLang, 'Barsiisota (Teacher)', 'Teachers', 'መምህራን')}</option>
              <option value="guest">{pickLang(currentLang, 'Keessummoota (Guest)', 'Guests / Public', 'እንግዶች')}</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
            >
              <option value="all">{pickLang(currentLang, 'Haala Hunda', 'All Statuses', 'ሁሉም ሁኔታዎች')}</option>
              <option value="pending">{pickLang(currentLang, 'Deebii Eeggachaa Jiru', 'Pending Action', 'በመጠባበቅ ላይ')}</option>
              <option value="resolved">{pickLang(currentLang, 'Deebiin Kenname / Xumurame', 'Replied / Resolved', 'ምላሽ የተሰጠው')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Unified Inbox Feed */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          {pickLang(
            currentLang,
            'Ergaan ykn gaaffiin calallii kana keessa jiru hin argamne.',
            'No requests match the selected filters.',
            'ከዚህ ማጣሪያ ጋር የሚዛመድ መልዕክት አልተገኘም።'
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const isReplying = activeReplyItemId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded border font-bold uppercase ${roleBadgeClass(
                          item.senderRole
                        )}`}
                      >
                        {item.senderRole}
                      </span>
                      <span className="font-bold text-slate-900 text-xs">{item.senderName}</span>
                      {item.senderPhone && (
                        <span className="font-mono text-slate-500">{item.senderPhone}</span>
                      )}
                      <span className="font-mono text-slate-400">· {item.rawRefId}</span>
                      <span className="text-amber-800 font-semibold">· {categoryTitle(item.category)}</span>
                      {item.cloudSynced && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <Cloud className="w-3 h-3" />
                          SQL
                        </span>
                      )}
                    </div>

                    <h4 className="font-serif text-base font-bold text-[#0b172a]">{item.subject}</h4>
                    <p className="text-xs text-slate-700 leading-relaxed">{item.message}</p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span
                      className={`px-2.5 py-0.5 rounded border text-[10px] font-bold uppercase ${statusBadgeClass(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {item.createdAt}
                    </span>
                  </div>
                </div>

                {/* Existing Admin Reply */}
                {item.adminReply && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                    <span className="font-bold text-emerald-800 block text-[11px]">
                      Deebii Admin ({item.repliedBy || currentAdmin.name}) {item.repliedAt ? `· ${item.repliedAt}` : ''}:
                    </span>
                    <span>{item.adminReply}</span>
                  </div>
                )}

                {/* Action Footer */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {item.attachmentDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewAttachment?.({
                            title: `${item.senderName} · ${item.subject}`,
                            dataUrl: item.attachmentDataUrl!,
                            fileName: item.attachmentName
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{item.attachmentName || 'Attachment Ilaali'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveReplyItemId(isReplying ? null : item.id);
                        setReplyDraft(item.adminReply || '');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0b172a] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquareReply className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isReplying ? 'Cufi' : 'Deebii Kenni (Reply)'}</span>
                    </button>

                    {item.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDispatchReply(item, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDispatchReply(item, 'rejected')}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Two-Way Reply Composer */}
                {isReplying && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <label className="block text-xs font-bold text-slate-800">
                      {pickLang(
                        currentLang,
                        `Deebii kallattii gara ${item.senderName} ergi (Notification + Cloud SQL):`,
                        `Two-Way Reply to ${item.senderName} (Syncs to Notification Center & Cloud SQL):`,
                        `ለ ${item.senderName} ቀጥተኛ መልስ ይላኩ:`
                      )}
                    </label>
                    <textarea
                      rows={3}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={pickLang(
                        currentLang,
                        'Deebii keessan barreessaa...',
                        'Write official Admin reply or resolution notes...',
                        'መልስዎን እዚህ ይጻፉ...'
                      )}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden"
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleDispatchReply(item, 'replied')}
                        className="px-4 py-1.5 rounded-lg bg-[#0b172a] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5 text-amber-400" />
                        <span>Deebii Ergi (Reply)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDispatchReply(item, 'approved')}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve &amp; Send Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDispatchReply(item, 'rejected')}
                        className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject &amp; Notify</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
