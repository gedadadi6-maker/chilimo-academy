import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Monitor,
  Plus,
  Wrench,
  XCircle
} from 'lucide-react';
import {
  CampusHelpdeskTicket,
  CampusResourceBooking,
  Language
} from '../types';
import {
  cancelCampusResourceBooking,
  createCampusResourceBooking,
  createHelpdeskTicket,
  getStoredHelpdeskTickets,
  getStoredResourceBookings,
  updateHelpdeskTicketStatus
} from '../data/mockData';
import { pickLang } from '../translations';

interface CampusResourceHelpdeskPanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'teacher';
  actorId: string;
  actorName: string;
  onNotify?: (msg: string) => void;
}

const SHARED_RESOURCES: Array<{
  name: string;
  category: CampusResourceBooking['resourceCategory'];
}> = [
  { name: 'Computer & Coding Lab (28 PCs)', category: 'lab' },
  { name: 'Science & Microscope Lab', category: 'lab' },
  { name: 'Epson Smart Projector Kit #1', category: 'av_tech' },
  { name: 'Mobile Tablet Cart (20 Tablets)', category: 'av_tech' },
  { name: 'Main Auditorium Sound & Screen', category: 'hall' }
];

export const CampusResourceHelpdeskPanel: React.FC<CampusResourceHelpdeskPanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  onNotify
}) => {
  const [subTab, setSubTab] = useState<'bookings' | 'helpdesk'>('bookings');
  const [bookings, setBookings] = useState<CampusResourceBooking[]>(() =>
    getStoredResourceBookings()
  );
  const [tickets, setTickets] = useState<CampusHelpdeskTicket[]>(() =>
    getStoredHelpdeskTickets()
  );

  const [resourceName, setResourceName] = useState(SHARED_RESOURCES[0].name);
  const [bookingDate, setBookingDate] = useState('2026-11-24');
  const [periodNumber, setPeriodNumber] = useState<number>(1);
  const [gradeLevel, setGradeLevel] = useState('Grade 7 - Section B');
  const [purpose, setPurpose] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);

  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketCategory, setTicketCategory] =
    useState<CampusHelpdeskTicket['category']>('projector_av');
  const [ticketLocation, setTicketLocation] = useState('Room 204');
  const [ticketPriority, setTicketPriority] =
    useState<CampusHelpdeskTicket['priority']>('normal');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketFilter, setTicketFilter] = useState<'all' | CampusHelpdeskTicket['status']>('all');

  const [techNoteMap, setTechNoteMap] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  const handleBookResource = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    const meta = SHARED_RESOURCES.find((r) => r.name === resourceName);
    const res = createCampusResourceBooking({
      resourceName,
      resourceCategory: meta?.category || 'lab',
      bookingDate,
      periodNumber,
      gradeLevel,
      purpose: purpose.trim() || 'Scheduled class technology instruction',
      bookedById: actorId,
      bookedByName: actorName
    });
    if (!res.ok) {
      setBookingError(res.error || 'Booking conflict detected.');
      return;
    }
    setBookings(res.bookings);
    setPurpose('');
    const msg = pickLang(
      currentLang,
      `${resourceName} Piriyoodii ${periodNumber}f qabameera.`,
      `Confirmed ${resourceName} reservation for ${bookingDate} (Period ${periodNumber}).`,
      `${resourceName} ለ${bookingDate} (ክፍለ-ጊዜ ${periodNumber}) ተይዟል።`
    );
    setToast(msg);
    onNotify?.(msg);
  };

  const handleCancelBooking = (id: string) => {
    setBookings(cancelCampusResourceBooking(id));
    setToast('Reservation cancelled and slot released.');
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketTitle.trim()) return;
    const updated = createHelpdeskTicket({
      title: ticketTitle.trim(),
      category: ticketCategory,
      location: ticketLocation.trim() || 'Main Campus',
      priority: ticketPriority,
      description: ticketDesc.trim() || ticketTitle.trim(),
      reportedById: actorId,
      reportedByName: actorName
    });
    setTickets(updated);
    setTicketTitle('');
    setTicketDesc('');
    const msg = pickLang(
      currentLang,
      "Gabaasni suphaa IT & Meeshaa galmaa'eera.",
      'IT & Facility support ticket logged.',
      'የቴክኒክ ድጋፍ ትኬት ተመዝግቧል።'
    );
    setToast(msg);
    onNotify?.(msg);
  };

  const handleUpdateTicket = (
    ticketId: string,
    status: CampusHelpdeskTicket['status']
  ) => {
    const note = techNoteMap[ticketId];
    const updated = updateHelpdeskTicketStatus(
      ticketId,
      status,
      actorName,
      note && note.trim() ? note.trim() : undefined
    );
    setTickets(updated);
    setToast(`Ticket ${ticketId} marked as ${status.replace('_', ' ')}.`);
  };

  const filteredTickets = useMemo(() => {
    if (ticketFilter === 'all') return tickets;
    return tickets.filter((t) => t.status === ticketFilter);
  }, [tickets, ticketFilter]);

  const activeBookingCount = bookings.filter((b) => b.status === 'confirmed').length;
  const openTicketCount = tickets.filter((t) => t.status !== 'resolved').length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {pickLang(
              currentLang,
              'Bulchiinsa Laabii, Pirojektaraa & Suphaa Teeknolojii Mooraa',
              'Smart Lab Scheduling · Conflict Guard · Campus IT Support Desk',
              'ስማርት የላብራቶሪ ቦታ ማስያዣ እና የIT ድጋፍ ማዕከል'
            )}
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            {pickLang(
              currentLang,
              'Smart Lab Booking & Campus IT Helpdesk',
              'Smart Lab Booking & Campus IT Helpdesk',
              'የላብራቶሪ ማስያዣ እና የIT ድጋፍ ዴስክ'
            )}
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('bookings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'bookings'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Lab &amp; Tech Booking ({activeBookingCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('helpdesk')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'helpdesk'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>IT &amp; Facility Helpdesk ({openTicketCount})</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {subTab === 'bookings' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleBookResource}
            className="xl:col-span-5 rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-amber-600" />
              {pickLang(
                currentLang,
                'Laabii ykn Pirojektara Qabadhu',
                'Reserve Shared Lab or AV Kit',
                'የጋራ ላብራቶሪ ወይም መሳሪያ ይያዙ'
              )}
            </h3>

            {bookingError && (
              <div className="flex items-start gap-2 p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 text-xs">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{bookingError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Equipment / Lab
              </label>
              <select
                value={resourceName}
                onChange={(e) => setResourceName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {SHARED_RESOURCES.map((res) => (
                  <option key={res.name} value={res.name}>
                    {res.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Period</label>
                <select
                  value={periodNumber}
                  onChange={(e) => setPeriodNumber(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white tabular-nums"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <option key={p} value={p}>
                      Period {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Class / Grade</label>
              <input
                type="text"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Instructional Purpose
              </label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g., Grade 7 Biology microscope practical"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              <Plus className="w-4 h-4" />
              Confirm Period Reservation
            </button>
          </form>

          <div className="xl:col-span-7 rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Campus Resource Schedule</h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {activeBookingCount} active slot(s)
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {bookings.map((bk) => (
                <div
                  key={bk.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900">{bk.resourceName}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      {bk.bookingDate} · Period {bk.periodNumber} · {bk.gradeLevel} ·{' '}
                      <span className="font-medium text-slate-800">{bk.bookedByName}</span>
                    </div>
                    <div className="text-xs text-slate-500">{bk.purpose}</div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-semibold capitalize ${
                        bk.status === 'confirmed' ? 'text-emerald-700' : 'text-slate-400 line-through'
                      }`}
                    >
                      {bk.status}
                    </span>
                    {bk.status === 'confirmed' &&
                      (viewerRole === 'admin' || bk.bookedById === actorId) && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(bk.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:text-rose-700 hover:border-rose-200"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Release
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'helpdesk' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitTicket}
            className="xl:col-span-5 rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-600" />
              {pickLang(
                currentLang,
                'Rakkoo IT ykn Meeshaa Gabaasi',
                'Log Classroom Tech or Facility Issue',
                'የIT ወይም የክፍል ችግር ያሳውቁ'
              )}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Issue Summary</label>
              <input
                type="text"
                required
                value={ticketTitle}
                onChange={(e) => setTicketTitle(e.target.value)}
                placeholder="e.g., Smartboard audio muted in Grade 8A"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={ticketCategory}
                  onChange={(e) =>
                    setTicketCategory(e.target.value as CampusHelpdeskTicket['category'])
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  <option value="projector_av">Projector / AV</option>
                  <option value="wifi_network">Wi-Fi / Network</option>
                  <option value="computer_lab">Computer Lab</option>
                  <option value="printer_office">Printer / Office</option>
                  <option value="classroom_facility">Classroom Facility</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
                <select
                  value={ticketPriority}
                  onChange={(e) =>
                    setTicketPriority(e.target.value as CampusHelpdeskTicket['priority'])
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="critical">Critical (Blocks Class)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Room / Campus Location
              </label>
              <input
                type="text"
                value={ticketLocation}
                onChange={(e) => setTicketLocation(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Details</label>
              <textarea
                rows={2}
                value={ticketDesc}
                onChange={(e) => setTicketDesc(e.target.value)}
                placeholder="Describe symptom or equipment ID..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-amber-600 text-white hover:bg-amber-700"
            >
              <Plus className="w-4 h-4" />
              Submit Support Ticket
            </button>
          </form>

          <div className="xl:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['all', 'open', 'in_progress', 'resolved'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTicketFilter(st)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                      ticketFilter === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {filteredTickets.length} ticket(s)
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {filteredTickets.map((tk) => (
                <div key={tk.id} className="p-4 space-y-2.5 bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {tk.id} · {tk.location} · Priority:{' '}
                        <span
                          className={
                            tk.priority === 'critical'
                              ? 'text-rose-700 font-semibold'
                              : tk.priority === 'high'
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-700 font-semibold'
                          }
                        >
                          {tk.priority.toUpperCase()}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-0.5">{tk.title}</h4>
                    </div>
                    <span
                      className={`text-xs font-semibold capitalize ${
                        tk.status === 'resolved'
                          ? 'text-emerald-700'
                          : tk.status === 'in_progress'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {tk.status.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">{tk.description}</p>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Reported by {tk.reportedByName} · {tk.createdAt}
                    {tk.assignedTechnician ? ` · Assigned: ${tk.assignedTechnician}` : ''}
                  </div>
                  {tk.resolutionNote && (
                    <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                      Technician Note: {tk.resolutionNote}
                    </div>
                  )}

                  {viewerRole === 'admin' && tk.status !== 'resolved' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={techNoteMap[tk.id] ?? ''}
                        onChange={(e) =>
                          setTechNoteMap((prev) => ({ ...prev, [tk.id]: e.target.value }))
                        }
                        placeholder="Add technician resolution note..."
                        className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                      />
                      {tk.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateTicket(tk.id, 'in_progress')}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          Assign Tech
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUpdateTicket(tk.id, 'resolved')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
