import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Calendar,
  Bus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  Plus,
  Users,
} from 'lucide-react';
import { BusRoute, FieldTripConsentRecord, FieldTripEvent, Language, UserAccount } from '../types';
import {
  createFieldTripEvent,
  getStoredBuses,
  getStoredFieldTripConsents,
  getStoredFieldTrips,
  getStoredStudentAllergies,
  getStoredUsers,
  signFieldTripConsent,
} from '../data/mockData';

interface FieldTripConsentPanelProps {
  currentLang: Language;
  viewerRole: 'parent' | 'teacher' | 'admin';
  actorId: string;
  actorName: string;
  defaultStudentId?: string;
  onNotify: (msg: string) => void;
}

export const FieldTripConsentPanel: React.FC<FieldTripConsentPanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  defaultStudentId,
  onNotify,
}) => {
  const [trips, setTrips] = useState<FieldTripEvent[]>(getStoredFieldTrips);
  const [consents, setConsents] = useState<FieldTripConsentRecord[]>(getStoredFieldTripConsents);
  const [buses] = useState<BusRoute[]>(getStoredBuses);
  const [students] = useState<UserAccount[]>(() =>
    getStoredUsers().filter((u) => u.role === 'student')
  );

  const [selectedTripId, setSelectedTripId] = useState<string>(() => trips[0]?.id || '');
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);

  // Create excursion form
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [targetGrades, setTargetGrades] = useState('Grade 6 - Grade 8');
  const [tripDate, setTripDate] = useState('2026-12-20');
  const [departureTime, setDepartureTime] = useState('08:30 AM');
  const [returnTime, setReturnTime] = useState('03:30 PM');
  const [busAssigned, setBusAssigned] = useState(
    buses[0] ? `${buses[0].busNumber} (${buses[0].routeTitle})` : 'BUS-01 (Burayu Gefersa)'
  );
  const [feeEtb, setFeeEtb] = useState('150');
  const [safetyChecklist, setSafetyChecklist] = useState(
    'School ID card, water bottle, parent phone active, first-aid officer onboard'
  );

  // Parent E-Consent inputs
  const linkedStudent = useMemo(
    () => students.find((s) => s.id === (defaultStudentId || '151')) || students[0],
    [students, defaultStudentId]
  );
  const studentAllergy = useMemo(
    () =>
      getStoredStudentAllergies().find((a) => a.studentId === (linkedStudent?.id || '151')),
    [linkedStudent?.id]
  );

  const [emergencyPhone, setEmergencyPhone] = useState<string>(
    studentAllergy?.parentPhone || '0911456789'
  );
  const [allergyNote, setAllergyNote] = useState<string>(
    studentAllergy
      ? `${studentAllergy.allergens} (${studentAllergy.dietaryPreference})`
      : 'No known allergies'
  );

  const pick = (om: string, en: string, am: string) =>
    currentLang === 'om' ? om : currentLang === 'am' ? am : en;

  useEffect(() => {
    const sync = () => {
      const latestTrips = getStoredFieldTrips();
      setTrips(latestTrips);
      setConsents(getStoredFieldTripConsents());
      if (!selectedTripId && latestTrips[0]) setSelectedTripId(latestTrips[0].id);
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, [selectedTripId]);

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) || trips[0],
    [trips, selectedTripId]
  );

  const tripConsents = useMemo(
    () => (activeTrip ? consents.filter((c) => c.tripId === activeTrip.id) : []),
    [consents, activeTrip]
  );

  const handleCreateTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !destination.trim()) return;
    const created = createFieldTripEvent({
      title: title.trim(),
      destination: destination.trim(),
      targetGrades: targetGrades.trim() || 'Grade 1 - Grade 8',
      tripDate,
      departureTime,
      returnTime,
      busAssigned,
      leadTeacher: actorName,
      feeEtb: Math.max(0, Number(feeEtb) || 0),
      safetyChecklist,
    });
    setTrips(getStoredFieldTrips());
    setSelectedTripId(created.id);
    setShowCreateForm(false);
    setTitle('');
    setDestination('');
    onNotify(
      pick(
        `Imalli barnootaa haaraan (${created.title}) maxxanfamee maatiif beeksisni ergameera.`,
        `Excursion "${created.title}" published & parent e-consent alert sent.`,
        `አዲሱ የትምህርት ጉዞ (${created.title}) ተለጥፎ ለወላጆች ማሳወቂያ ተልኳል።`
      )
    );
  };

  const handleParentSign = (tripId: string, decision: 'approved' | 'declined') => {
    if (!linkedStudent) return;
    const saved = signFieldTripConsent({
      tripId,
      studentId: linkedStudent.id,
      studentName: linkedStudent.name,
      gradeLevel: linkedStudent.departmentOrGrade || 'Grade 7',
      parentId: actorId,
      parentName: actorName,
      emergencyPhone: emergencyPhone.trim() || '0911000000',
      allergyNote: allergyNote.trim() || 'None reported',
      decision,
    });
    setConsents(getStoredFieldTripConsents());
    onNotify(
      saved.decision === 'approved'
        ? pick(
            `Eeyyamni imalaa (${saved.studentName}) mallattaa’ee barsiisaaf ergameera.`,
            `E-consent APPROVED signed for ${saved.studentName}.`,
            `የጉዞ ፈቃድ ለ${saved.studentName} ተፈርሟል።`
          )
        : pick(
            `Eeyyamni imalaa (${saved.studentName}) hin eeyyamamne jedhamee galmaa’eera.`,
            `E-consent DECLINED recorded for ${saved.studentName}.`,
            `የጉዞ አለመሳተፍ ምርጫ ለ${saved.studentName} ተመዝግቧል።`
          )
    );
  };

  const handleExportCsv = () => {
    if (!activeTrip) return;
    const headers = ['ConsentID', 'StudentName', 'Grade', 'ParentName', 'EmergencyPhone', 'AllergyNote', 'Decision', 'SignedAt'];
    const rows = tripConsents.map((c) => [
      c.id,
      `"${c.studentName.replace(/"/g, '""')}"`,
      `"${c.gradeLevel}"`,
      `"${c.parentName.replace(/"/g, '""')}"`,
      c.emergencyPhone,
      `"${c.allergyNote.replace(/"/g, '""')}"`,
      c.decision,
      c.signedAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `field-trip-roster-${activeTrip.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0f1e36] text-amber-400 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif text-xl font-bold text-[#0f1e36]">
              {pick(
                'Eeyyama Imala Barnootaa & Daawwannaa (E-Consent)',
                'Digital Field Trip & Activity E-Consent',
                'የትምህርት ጉዞ እና የእንቅስቃሴ ዲጂታል ፈቃድ'
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {pick(
                'Imala barnootaa karoorsi, gorsa alarjii maatii ilaali, akkasumas eeyyama dijitaalaan mallatteessi.',
                'Publish excursions linked to school buses, auto-pull student medical allergies & collect instant parent e-consents.',
                'የትምህርት ጉዞዎችን ያዘጋጁ፤ የህክምና/አለርጂ ማስታወሻን በራስ-ሰር ያሳዩ እና የወላጅ ዲጂታል ፈቃድ ይሰብስቡ።'
              )}
            </p>
          </div>
        </div>
        {(viewerRole === 'admin' || viewerRole === 'teacher') && (
          <button
            onClick={() => setShowCreateForm((v) => !v)}
            className="px-4 py-2.5 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>{pick('Imala Haaraa Uumi', 'Publish Field Trip', 'አዲስ ጉዞ አዘጋጅ')}</span>
          </button>
        )}
      </div>

      {/* Staff Create Trip Form */}
      {(viewerRole === 'admin' || viewerRole === 'teacher') && showCreateForm && (
        <form onSubmit={handleCreateTrip} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h4 className="font-bold text-sm text-[#0f1e36]">
            {pick('Imala Barnootaa Haaraa Galmeessi', 'Create New Excursion & Parent Consent Notice', 'አዲስ የጉዞ ፕሮግራም መዝግብ')}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={pick('Mata duree imalaa', 'Excursion Title', 'የጉዞው ርዕስ')}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={pick('Bakka deeman', 'Destination', 'መድረሻ ቦታ')}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="text"
              value={targetGrades}
              onChange={(e) => setTargetGrades(e.target.value)}
              placeholder="Target Grades (e.g. Grade 5 - 8)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="date"
              value={tripDate}
              onChange={(e) => setTripDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                placeholder="08:30 AM"
                className="w-1/2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
              <input
                type="text"
                value={returnTime}
                onChange={(e) => setReturnTime(e.target.value)}
                placeholder="03:30 PM"
                className="w-1/2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>
            <select
              value={busAssigned}
              onChange={(e) => setBusAssigned(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              {buses.map((b) => (
                <option key={b.id} value={`${b.busNumber} (${b.routeTitle})`}>
                  {b.busNumber} ({b.routeTitle})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="number"
              value={feeEtb}
              onChange={(e) => setFeeEtb(e.target.value)}
              placeholder="Fee ETB (0 if free)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
            <input
              type="text"
              value={safetyChecklist}
              onChange={(e) => setSafetyChecklist(e.target.value)}
              placeholder="Safety checklist"
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              {pick('Dhiisi', 'Cancel', 'ሰርዝ')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0f1e36] text-xs font-extrabold cursor-pointer"
            >
              {pick('Maxxansi & Beeksisa Ergi', 'Publish Excursion', 'ጉዞውን ይለጥፉ')}
            </button>
          </div>
        </form>
      )}

      {/* Trips Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {trips.map((trip) => {
          const isSelected = activeTrip?.id === trip.id;
          const approvedCount = consents.filter(
            (c) => c.tripId === trip.id && c.decision === 'approved'
          ).length;
          const parentSigned = linkedStudent
            ? consents.find((c) => c.tripId === trip.id && c.studentId === linkedStudent.id)
            : undefined;

          return (
            <div
              key={trip.id}
              onClick={() => setSelectedTripId(trip.id)}
              className={`bg-white rounded-2xl border p-5 cursor-pointer transition space-y-3 ${
                isSelected ? 'border-[#0f1e36] ring-1 ring-[#0f1e36]/20' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {trip.id} • {trip.targetGrades}
                  </span>
                  <h4 className="font-bold text-base text-[#0f1e36] mt-0.5">{trip.title}</h4>
                </div>
                <span className="text-xs font-bold font-mono tabular-nums text-[#0f1e36] bg-slate-100 px-2.5 py-1 rounded-lg shrink-0">
                  {trip.feeEtb > 0 ? `${trip.feeEtb} ETB` : pick('Bilisaa', 'Free', 'ነፃ')}
                </span>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>{trip.destination}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono">
                    {trip.tripDate} ({trip.departureTime} – {trip.returnTime})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Bus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {trip.busAssigned} • {trip.leadTeacher}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 flex items-center gap-1 font-mono tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  {approvedCount} {pick('eeyyama fudhate', 'approved', 'የተፈቀደ')}
                </span>
                {viewerRole === 'parent' && parentSigned && (
                  <span
                    className={`font-bold ${
                      parentSigned.decision === 'approved' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {parentSigned.decision === 'approved'
                      ? pick('Mallattaa’eera (Approved)', 'Signed Approved', 'ፈቃድ ተሰጥቷል')
                      : pick('Hin Eeyyamamne', 'Declined', 'አልተፈቀደም')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Parent E-Consent Sign Panel */}
      {viewerRole === 'parent' && activeTrip && linkedStudent && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h4 className="font-bold text-sm text-[#0f1e36]">
                {pick('Foomii Eeyyama Maatii (E-Consent):', 'Parent E-Consent Form:', 'የወላጅ ዲጂታል ፈቃድ:')} {activeTrip.title}
              </h4>
              <p className="text-xs text-slate-500">
                {pick('Barataa:', 'Student:', 'ተማሪ:')} {linkedStudent.name} ({linkedStudent.departmentOrGrade})
              </p>
            </div>
            <div className="text-xs text-slate-500">{activeTrip.safetyChecklist}</div>
          </div>

          {studentAllergy && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">{pick('Of-eeggannoo Alarjii Kaafiteeriyaa irraa argame:', 'Auto-pulled Medical / Allergy Alert:', 'ከካፍቴሪያ የተወሰደ የአለርጂ ማስጠንቀቂያ:')} </span>
                {studentAllergy.allergens} — {studentAllergy.dietaryPreference}. {studentAllergy.notes}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {pick('Bilbila Ariifachiisaa', 'Emergency Contact Phone', 'የአደጋ ጊዜ ስልክ')}
              </label>
              <input
                type="text"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {pick('Yaada Alarjii / Fayyaa', 'Allergy & Medical Note for Lead Teacher', 'የጤና / አለርጂ ማስታወሻ')}
              </label>
              <input
                type="text"
                value={allergyNote}
                onChange={(e) => setAllergyNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => handleParentSign(activeTrip.id, 'declined')}
              className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              <span>{pick('Hin Eeyyamu (Decline)', 'Decline Trip', 'አልፈቅድም')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleParentSign(activeTrip.id, 'approved')}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{pick('Nan Eeyyama & Mallatteessi', 'Sign & Approve Trip', 'ፈርሜ ፈቅጃለሁ')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Teacher / Admin Live Consent Roster */}
      {(viewerRole === 'teacher' || viewerRole === 'admin') && activeTrip && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm text-[#0f1e36]">
                {pick('Tarree Eeyyama Imalaa:', 'Live Consent Roster:', 'የጉዞ ፈቃድ ዝርዝር:')} {activeTrip.title}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTrip.safetyChecklist}
              </p>
            </div>
            <button
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0f1e36] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{pick('CSV Buufadhu', 'Export Roster CSV', 'CSV አውርድ')}</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">{pick('Barataa', 'Student', 'ተማሪ')}</th>
                  <th className="py-3 px-4">{pick('Maatii & Bilbila', 'Parent & Phone', 'ወላጅና ስልክ')}</th>
                  <th className="py-3 px-4">{pick('Alarjii / Fayyaa', 'Allergy Note', 'የጤና ማስታወሻ')}</th>
                  <th className="py-3 px-4">{pick('Murtii', 'Decision', 'ውሳኔ')}</th>
                  <th className="py-3 px-4">{pick('Yeroo Mallattoo', 'Signed At', 'የተፈረመበት')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tripConsents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      {pick('Eeyyamni maatii ammaaf hin galmoofne.', 'No parent signatures yet for this excursion.', 'እስካሁን የተፈረመ ፈቃድ የለም።')}
                    </td>
                  </tr>
                ) : (
                  tripConsents.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0f1e36]">{c.studentName}</div>
                        <div className="text-[11px] text-slate-500">{c.gradeLevel}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-700">{c.parentName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{c.emergencyPhone}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{c.allergyNote}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                            c.decision === 'approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {c.decision === 'approved'
                            ? pick('Eeyyamameera', 'Approved', 'ተፈቅዷል')
                            : pick('Hin Eeyyamamne', 'Declined', 'አልተፈቀደም')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{c.signedAt}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
