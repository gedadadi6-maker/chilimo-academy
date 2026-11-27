import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  Trash2,
  UserCheck,
  XCircle
} from 'lucide-react';
import { Language, ParentTeacherMeetingSlot, UserAccount } from '../types';
import {
  bookPtmSlot,
  cancelPtmBooking,
  createPtmSlot,
  deletePtmSlot,
  getStoredPtmSlots,
  getStoredUsers,
  updatePtmSlotStatus
} from '../data/mockData';
import { pickLang } from '../translations';

interface PtmAndHomeworkPanelProps {
  currentLang: Language;
  viewerRole: 'admin' | 'teacher' | 'parent';
  currentUser: UserAccount;
  linkedStudent?: { id: string; name: string; grade?: string };
  onNotify?: (msg: string) => void;
}

export const PtmAndHomeworkPanel: React.FC<PtmAndHomeworkPanelProps> = ({
  currentLang,
  viewerRole,
  currentUser,
  linkedStudent,
  onNotify
}) => {
  const [slots, setSlots] = useState<ParentTeacherMeetingSlot[]>(() => getStoredPtmSlots());
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'booked' | 'completed'>('all');

  // Booking modal state for parents
  const [bookingSlot, setBookingSlot] = useState<ParentTeacherMeetingSlot | null>(null);
  const [bookingTopic, setBookingTopic] = useState<string>('');

  // Teacher / Admin create slot form
  const teachers = getStoredUsers().filter((u) => u.role === 'teacher');
  const [newTeacherName, setNewTeacherName] = useState<string>(
    viewerRole === 'teacher' ? currentUser.name : teachers[0]?.name || 'Barsiisaa Chala Worku'
  );
  const [newTeacherId, setNewTeacherId] = useState<string>(
    viewerRole === 'teacher' ? currentUser.id : teachers[0]?.id || '153'
  );
  const [newSubject, setNewSubject] = useState<string>(
    currentUser.departmentOrGrade || 'General Academic Consultation'
  );
  const [newDate, setNewDate] = useState<string>('2026-11-30');
  const [newTime, setNewTime] = useState<string>('09:00 AM - 09:20 AM');
  const [newMode, setNewMode] = useState<ParentTeacherMeetingSlot['mode']>('In-Person (Burayu Campus)');
  const [newLocation, setNewLocation] = useState<string>('Faculty Consultation Room 1');

  useEffect(() => {
    const sync = () => setSlots(getStoredPtmSlots());
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const visibleSlots = slots.filter((s) => {
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    if (viewerRole === 'teacher') {
      return (
        s.teacherId === currentUser.id ||
        s.teacherName.toLowerCase() === currentUser.name.toLowerCase()
      );
    }
    return true;
  });

  const handleCreateSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = createPtmSlot({
      teacherId: newTeacherId,
      teacherName: newTeacherName,
      subjectOrDept: newSubject,
      meetingDate: newDate,
      timeSlot: newTime,
      mode: newMode,
      roomOrLocation: newLocation
    });
    setSlots(updated);
    onNotify?.(`PTM consultation slot published for ${newDate} (${newTime}).`);
  };

  const handleBookConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingSlot) return;
    const res = bookPtmSlot({
      slotId: bookingSlot.id,
      parentId: currentUser.id,
      parentName: currentUser.name,
      parentPhone: currentUser.phone || '0912305111',
      studentId: linkedStudent?.id || currentUser.studentIdLinked || '151',
      studentName: linkedStudent?.name || 'Biqila Tolera Gemeda',
      topicNote: bookingTopic
    });
    setSlots(res.slots);
    setBookingSlot(null);
    setBookingTopic('');
    onNotify?.(res.message);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-600" />
            <h3 className="font-serif text-lg font-bold text-[#0f1e36]">
              {pickLang(
                currentLang,
                'Sagantaa Walgahii Maatii fi Barsiisaa (1-on-1 PTM Scheduler)',
                'Parent–Teacher Meeting (PTM) Slot Scheduler',
                'የወላጅና መምህር የምክክር ቀጠሮ'
              )}
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {viewerRole === 'parent'
              ? 'Book 20-minute private consultation meetings with your child’s teachers in person or by phone.'
              : 'Publish available consultation time slots, review parent bookings, and track completed parent conferences.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {(['all', 'available', 'booked', 'completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition ${
                statusFilter === st ? 'bg-[#0f1e36] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {(viewerRole === 'admin' || viewerRole === 'teacher') && (
          <form
            onSubmit={handleCreateSlot}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs"
          >
            <h4 className="font-serif font-bold text-base text-[#0f1e36] pb-2 border-b border-slate-100 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-amber-600" />
              <span>Publish PTM Consultation Slot</span>
            </h4>

            {viewerRole === 'admin' && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Teacher</label>
                <select
                  value={newTeacherId}
                  onChange={(e) => {
                    const t = teachers.find((x) => x.id === e.target.value);
                    setNewTeacherId(e.target.value);
                    if (t) setNewTeacherName(t.name);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Subject / Focus Area</label>
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Meeting Date</label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  required
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Time Window</label>
                <input
                  type="text"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  required
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Format</label>
              <select
                value={newMode}
                onChange={(e) => setNewMode(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
              >
                <option value="In-Person (Burayu Campus)">In-Person (Burayu Campus)</option>
                <option value="Phone / Video Call">Phone / Video Call</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Room or Call Contact</label>
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#0f1e36] hover:bg-slate-800 text-white rounded-xl font-bold cursor-pointer"
            >
              Publish Consultation Slot
            </button>
          </form>
        )}

        <div className={viewerRole === 'parent' ? 'lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-4' : 'lg:col-span-8 space-y-3'}>
          {visibleSlots.map((slot) => {
            const isBookedByMe = slot.bookedByParentId === currentUser.id;
            return (
              <div
                key={slot.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0f1e36] inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-600" />
                      {slot.meetingDate}
                      <span aria-hidden="true">·</span>
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      {slot.timeSlot}
                    </span>

                    <span
                      className={`text-[11px] font-bold uppercase ${
                        slot.status === 'available'
                          ? 'text-emerald-700'
                          : slot.status === 'booked'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {slot.status}
                    </span>
                  </div>

                  <div>
                    <h5 className="font-serif font-bold text-base text-[#0f1e36]">{slot.teacherName}</h5>
                    <div className="text-xs text-slate-600">{slot.subjectOrDept}</div>
                  </div>

                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{slot.mode} · {slot.roomOrLocation}</span>
                  </div>

                  {slot.bookedByParentName && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="font-bold text-[#0f1e36]">
                        Booked by: {slot.bookedByParentName} ({slot.studentName})
                      </div>
                      {slot.topicNote && <p className="text-slate-600">Topic: {slot.topicNote}</p>}
                      {slot.teacherSummary && (
                        <p className="text-emerald-800 font-semibold pt-1 border-t border-slate-200">
                          Notes: {slot.teacherSummary}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  {viewerRole === 'parent' && slot.status === 'available' && (
                    <button
                      type="button"
                      onClick={() => setBookingSlot(slot)}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Book Consultation Slot</span>
                    </button>
                  )}

                  {viewerRole === 'parent' && isBookedByMe && slot.status === 'booked' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlots(cancelPtmBooking(slot.id));
                        onNotify?.('Consultation booking cancelled.');
                      }}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel Booking</span>
                    </button>
                  )}

                  {(viewerRole === 'teacher' || viewerRole === 'admin') && slot.status === 'booked' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlots(
                          updatePtmSlotStatus(
                            slot.id,
                            'completed',
                            slot.teacherSummary || 'Parent conference completed with action plan.'
                          )
                        );
                        onNotify?.('Meeting marked as completed.');
                      }}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Completed</span>
                    </button>
                  )}

                  {(viewerRole === 'teacher' || viewerRole === 'admin') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlots(deletePtmSlot(slot.id));
                        onNotify?.('PTM slot removed.');
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-800 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Parent Booking Topic Modal */}
      {bookingSlot && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleBookConfirm}
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h4 className="font-serif font-bold text-base text-[#0f1e36]">
                Confirm PTM Consultation
              </h4>
              <button
                type="button"
                onClick={() => setBookingSlot(null)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
              <div className="font-bold text-[#0f1e36]">{bookingSlot.teacherName}</div>
              <div className="font-mono text-slate-600">
                {bookingSlot.meetingDate} · {bookingSlot.timeSlot}
              </div>
              <div className="text-slate-500">{bookingSlot.mode} ({bookingSlot.roomOrLocation})</div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Discussion Topic / Questions for Teacher
              </label>
              <textarea
                rows={3}
                value={bookingTopic}
                onChange={(e) => setBookingTopic(e.target.value)}
                placeholder="e.g. Midterm results, homework progress, or classroom conduct..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookingSlot(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0f1e36] text-white rounded-lg font-bold cursor-pointer"
              >
                Confirm Booking
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
