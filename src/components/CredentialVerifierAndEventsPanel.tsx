import React, { useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  CalendarDays,
  CheckCircle2,
  MapPin,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { CampusEventItem, Language, UserRole } from '../types';
import {
  createCampusEvent,
  CredentialVerificationResult,
  deleteCampusEvent,
  getStoredCampusEvents,
  toggleCampusEventRsvp,
  verifySchoolCredentialByQuery
} from '../data/mockData';

interface CredentialVerifierAndEventsPanelProps {
  currentLang: Language;
  viewerRole: UserRole;
  viewerId: string;
  viewerName: string;
  initialSubTab?: 'events' | 'verifier';
  onNotify?: (msg: string) => void;
}

export const CredentialVerifierAndEventsPanel: React.FC<
  CredentialVerifierAndEventsPanelProps
> = ({
  currentLang,
  viewerRole,
  viewerId,
  viewerName,
  initialSubTab = 'events',
  onNotify
}) => {
  const isStaff = viewerRole === 'admin' || viewerRole === 'teacher';
  const isGuest = viewerRole === 'guest';
  const [subTab, setSubTab] = useState<'events' | 'verifier'>(initialSubTab);
  const [events, setEvents] = useState<CampusEventItem[]>(() => getStoredCampusEvents());
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [rsvpMode, setRsvpMode] = useState<'attending' | 'participant' | 'parent_volunteer'>(
    viewerRole === 'student'
      ? 'participant'
      : viewerRole === 'parent'
      ? 'parent_volunteer'
      : 'attending'
  );

  // Event creation form (Admin / Teacher)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [titleEn, setTitleEn] = useState('');
  const [titleOm, setTitleOm] = useState('');
  const [evtCategory, setEvtCategory] = useState<CampusEventItem['category']>('science_fair');
  const [evtDate, setEvtDate] = useState('2026-12-26');
  const [evtTime, setEvtTime] = useState('09:00 AM - 01:00 PM');
  const [evtVenue, setEvtVenue] = useState('Chilimo Main Hall · Burayu');
  const [evtGrades, setEvtGrades] = useState('KG 1–Grade 8 & Families');
  const [evtDesc, setEvtDesc] = useState('');

  // Credential Verifier state
  const [verifyQuery, setVerifyQuery] = useState('151');
  const [verifyResult, setVerifyResult] = useState<CredentialVerificationResult>(() =>
    verifySchoolCredentialByQuery('151')
  );
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'all') return events;
    return events.filter((e) => e.category === categoryFilter);
  }, [events, categoryFilter]);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || !evtDesc.trim()) return;
    const updated = createCampusEvent({
      title: titleEn.trim(),
      titleOm: titleOm.trim() || titleEn.trim(),
      category: evtCategory,
      eventDate: evtDate,
      timeRange: evtTime,
      venue: evtVenue.trim(),
      targetGrades: evtGrades.trim(),
      organizer: viewerName,
      description: evtDesc.trim()
    });
    setEvents(updated);
    setTitleEn('');
    setTitleOm('');
    setEvtDesc('');
    setShowCreateForm(false);
    onNotify?.('Sagantaan haaraan mooraa Chilimo Academy keessatti maxxanfameera!');
  };

  const handleToggleRsvp = (eventId: string) => {
    const res = toggleCampusEventRsvp(eventId, {
      userId: viewerId,
      userName: viewerName,
      role: viewerRole,
      attendanceMode: rsvpMode
    });
    setEvents(res.events);
    onNotify?.(
      res.joined
        ? 'Hirmaannaan keessan sagantaa kanaaf galmaa’eera (RSVP Confirmed)!'
        : 'Galmeen hirmaannaa haqameera (RSVP Cancelled).'
    );
  };

  const handleVerifySubmit = (e?: React.FormEvent, explicitQuery?: string) => {
    e?.preventDefault();
    const q = explicitQuery ?? verifyQuery;
    setVerifyQuery(q);
    setVerifyResult(verifySchoolCredentialByQuery(q));
  };

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data) {
          handleVerifySubmit(undefined, decoded.data);
          onNotify?.('Koodiin QR suuraa irraa milkaa’inaan dubbifameera!');
        } else {
          onNotify?.('Suuraa kana keessatti koodiin QR ifaa ta’e hin argamne.');
        }
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tab Switch */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
            {subTab === 'events' ? (
              <CalendarDays className="w-5 h-5 text-amber-600" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            )}
            <span>
              {subTab === 'events'
                ? currentLang === 'om'
                  ? 'Gabatee Ayyaanaa & Sagantaa Mooraa (Campus Events & RSVP)'
                  : 'Campus Events, Fairs & Parent/Student RSVP Hub'
                : currentLang === 'om'
                ? 'Mirkaneessa Kaardii ID, Nagahee & Ragaa (QR Verifier)'
                : 'Official Credential, ID Card & Receipt QR Verifier'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {subTab === 'events'
              ? 'Publish academic fairs, Oromo cultural exhibitions, sports cups, and track family RSVPs.'
              : 'Authenticate Chilimo Academy Student/Teacher IDs, invoices, admission codes, and report cards.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('events')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'events'
                ? 'bg-white text-[#0f1e36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Campus Events & RSVP ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('verifier')}
            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === 'verifier'
                ? 'bg-white text-[#0f1e36] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            QR / Document Verifier
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: CAMPUS EVENTS & RSVP */}
      {subTab === 'events' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'all', label: 'All Events' },
                { id: 'science_fair', label: 'Science & STEM' },
                { id: 'cultural_day', label: 'Culture & Art' },
                { id: 'sports_cup', label: 'Sports' },
                { id: 'exam_prep', label: 'Exam Prep' },
                { id: 'parent_forum', label: 'Parent Forum' }
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                    categoryFilter === cat.id
                      ? 'bg-white text-[#0f1e36] shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isGuest && (
                <select
                  value={rsvpMode}
                  onChange={(e) => setRsvpMode(e.target.value as typeof rsvpMode)}
                  className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value="attending">RSVP: Attending Guest</option>
                  <option value="participant">RSVP: Student Participant</option>
                  <option value="parent_volunteer">RSVP: Parent Volunteer</option>
                </select>
              )}

              {isStaff && (
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-400" />
                  <span>New Campus Event</span>
                </button>
              )}
            </div>
          </div>

          {isStaff && showCreateForm && (
            <form
              onSubmit={handleCreateEvent}
              className="bg-white rounded-xl border border-slate-300 p-5 space-y-4"
            >
              <h4 className="font-bold text-sm text-[#0f1e36]">Publish New Campus Event</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Event Title (English)
                  </label>
                  <input
                    type="text"
                    required
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="e.g., Inter-Grade Football & Athletics Cup"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mata-duree (Afaan Oromoo)
                  </label>
                  <input
                    type="text"
                    value={titleOm}
                    onChange={(e) => setTitleOm(e.target.value)}
                    placeholder="e.g., Dorgommii Kubbaa Miilaa fi Atileetiksii"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                  <select
                    value={evtCategory}
                    onChange={(e) => setEvtCategory(e.target.value as CampusEventItem['category'])}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                  >
                    <option value="science_fair">Science & STEM Fair</option>
                    <option value="cultural_day">Cultural & Literary Day</option>
                    <option value="sports_cup">Sports & Athletics</option>
                    <option value="exam_prep">Grade 8 Exam Workshop</option>
                    <option value="parent_forum">Parent Open House</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
                    <input
                      type="date"
                      value={evtDate}
                      onChange={(e) => setEvtDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Time</label>
                    <input
                      type="text"
                      value={evtTime}
                      onChange={(e) => setEvtTime(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Venue</label>
                  <input
                    type="text"
                    value={evtVenue}
                    onChange={(e) => setEvtVenue(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Target Audience
                  </label>
                  <input
                    type="text"
                    value={evtGrades}
                    onChange={(e) => setEvtGrades(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Description / Instructions
                </label>
                <textarea
                  rows={2}
                  required
                  value={evtDesc}
                  onChange={(e) => setEvtDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-[#0f1e36] text-white rounded-lg cursor-pointer"
                >
                  Publish Event
                </button>
              </div>
            </form>
          )}

          {/* Event Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredEvents.map((ev) => {
              const myRsvp = ev.rsvps.find((r) => r.userId === viewerId);
              return (
                <div
                  key={ev.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-amber-800">
                        {ev.eventDate} · {ev.timeRange}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {ev.rsvps.length} Confirmed
                      </span>
                    </div>

                    <h4 className="font-serif text-base font-bold text-[#0f1e36] mt-2">
                      {currentLang === 'om' ? ev.titleOm : ev.title}
                    </h4>
                    {currentLang === 'om' && ev.title !== ev.titleOm && (
                      <div className="text-xs font-medium text-slate-500 mt-0.5">{ev.title}</div>
                    )}

                    <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
                      {ev.description}
                    </p>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {ev.venue}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {ev.targetGrades}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="text-[11px] text-slate-500">
                      Organizer: <strong className="text-slate-700">{ev.organizer}</strong>
                      {myRsvp && (
                        <span className="text-emerald-700 font-bold ml-2">
                          · You RSVP’d ({myRsvp.attendanceMode.replace('_', ' ')})
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {isStaff && (
                        <button
                          type="button"
                          onClick={() => {
                            setEvents(deleteCampusEvent(ev.id));
                            onNotify?.('Sagantaan haqameera.');
                          }}
                          className="p-2 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                          title="Delete Event"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {isGuest ? (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Sign in via Portal to RSVP
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleRsvp(ev.id)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            myRsvp
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100'
                              : 'bg-[#0f1e36] text-white hover:bg-[#1a3156]'
                          }`}
                        >
                          {myRsvp ? 'Registered (Cancel)' : 'RSVP / Join Event'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: OFFICIAL DOCUMENT & ID QR VERIFIER */}
      {subTab === 'verifier' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h4 className="font-serif text-base font-bold text-[#0f1e36] flex items-center gap-2">
              <QrCode className="w-4 h-4 text-amber-600" />
              <span>Lookup ID, Application, or Receipt</span>
            </h4>

            <form onSubmit={(e) => handleVerifySubmit(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Enter ID / Barcode / Invoice / Application Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={verifyQuery}
                    onChange={(e) => setVerifyQuery(e.target.value)}
                    placeholder="e.g., 151, CHA-2026-STU-151, BILL-101"
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Verify</span>
                  </button>
                </div>
              </div>
            </form>

            <div>
              <input
                ref={qrFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => qrFileInputRef.current?.click()}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-amber-600" />
                <span>Upload ID / Certificate PNG to Decode QR</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="text-[11px] font-semibold text-slate-500 mb-2">
                Quick Test Lookups:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['151', '153', 'CHA-2026-1049', 'BILL-101'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleVerifySubmit(undefined, sample)}
                    className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md text-[11px] font-mono font-semibold text-slate-700 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                {verifyResult.photoUrl ? (
                  <img
                    src={verifyResult.photoUrl}
                    alt={verifyResult.holderName}
                    className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center text-[#0f1e36]">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                )}

                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {verifyResult.referenceCode || 'NO CODE'}
                  </div>
                  <h4 className="font-serif text-lg font-bold text-[#0f1e36]">
                    {verifyResult.holderName || verifyResult.title}
                  </h4>
                  <p className="text-xs text-slate-600">{verifyResult.subtitle}</p>
                </div>
              </div>

              <div className="shrink-0">
                {verifyResult.statusBadge === 'VERIFIED_ACTIVE' && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>VERIFIED GENUINE</span>
                  </span>
                )}
                {verifyResult.statusBadge === 'PENDING' && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-300 text-xs font-bold">
                    <AlertCircle className="w-4 h-4" />
                    <span>PENDING</span>
                  </span>
                )}
                {(verifyResult.statusBadge === 'REVOKED_OR_UNPAID' ||
                  verifyResult.statusBadge === 'NOT_FOUND') && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-300 text-xs font-bold">
                    <XCircle className="w-4 h-4" />
                    <span>
                      {verifyResult.statusBadge === 'NOT_FOUND' ? 'NOT FOUND' : 'FLAGGED'}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {verifyResult.details.length > 0 ? (
              <div className="mt-4 divide-y divide-slate-100">
                {verifyResult.details.map((row) => (
                  <div
                    key={row.label}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="text-slate-500 font-medium">{row.label}</span>
                    <span className="font-semibold text-slate-900 font-mono text-right">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 text-xs text-slate-500">{verifyResult.subtitle}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
