import React, { useState, useEffect, useMemo } from 'react';
import { Trophy, BookOpen, CheckCircle2, Sparkles, Award } from 'lucide-react';
import { ChilimoHouseName, Language, ReadingChallengeLog } from '../types';
import {
  CHILIMO_HOUSES,
  getStudentHouse,
  getStoredReadingLogs,
  getStoredLibraryBooks,
  submitReadingChallengeLog,
  verifyAndBonusReadingLog,
} from '../data/mockData';

interface ReadingChallengeHouseCupPanelProps {
  currentLang: Language;
  viewerRole: 'student' | 'parent' | 'teacher' | 'admin';
  actorId: string;
  actorName: string;
  studentGrade?: string;
  onNotify: (msg: string) => void;
}

const HOUSE_META: Record<
  ChilimoHouseName,
  { accent: string; bar: string; mottoOm: string; mottoEn: string }
> = {
  Odaa: {
    accent: 'border-emerald-300 bg-emerald-50/70 text-emerald-900',
    bar: 'bg-emerald-600',
    mottoOm: 'Gaaddisa Beekumsaa & Tokkummaa',
    mottoEn: 'Shade of Wisdom & Unity',
  },
  Chilimo: {
    accent: 'border-amber-300 bg-amber-50/70 text-amber-900',
    bar: 'bg-amber-500',
    mottoOm: 'Bosona Jabaataa & Qulqulluu',
    mottoEn: 'Evergreen Strength & Integrity',
  },
  Burayu: {
    accent: 'border-sky-300 bg-sky-50/70 text-sky-900',
    bar: 'bg-sky-600',
    mottoOm: 'Hojii & Kalaqa Haaraa',
    mottoEn: 'Diligence & Innovation',
  },
  Gibe: {
    accent: 'border-indigo-300 bg-indigo-50/70 text-indigo-900',
    bar: 'bg-indigo-600',
    mottoOm: 'Bishaan Dhangala’aa & Guddina',
    mottoEn: 'Flowing Knowledge & Growth',
  },
};

const QUIZ_BANK = [
  {
    qOm: '1. Ergaa ijoo kitaaba dubbiste keessaa maal hubatte?',
    qEn: '1. What was the central theme of the reading section?',
    qAm: '1. ካነበቡት ክፍል ዋናው ቁም ነገር ምንድን ነው?',
    options: [
      { id: 'a', label: 'Key concepts, character actions & cause-effect' },
      { id: 'b', label: 'Unrelated cover colors only' },
      { id: 'c', label: 'Skipped summary without details' },
    ],
    correct: 'a',
  },
  {
    qOm: '2. Jechoota haaraa meeqa galmeessitee hiika isaanii baratte?',
    qEn: '2. How did you reinforce new vocabulary from this book?',
    qAm: '2. ከመጽሐፉ ያገኟቸውን አዳዲስ ቃላት እንዴት አጠናከሩ?',
    options: [
      { id: 'a', label: 'Did not read vocabulary' },
      { id: 'b', label: 'Noted key terms and used them in example sentences' },
      { id: 'c', label: 'Memorized page numbers only' },
    ],
    correct: 'b',
  },
  {
    qOm: '3. Barumsi kitaaba kanaa jireenya guyyuu wajjin akkamiin wal qabata?',
    qEn: '3. How can you apply the lesson to class or community life?',
    qAm: '3. የመጽሐፉን ትምህርት ከክፍል ወይም ከማህበረሰብ ህይወት ጋር እንዴት ያዛምዱታል?',
    options: [
      { id: 'a', label: 'No connection exists' },
      { id: 'b', label: 'Only useful for trivia' },
      { id: 'c', label: 'By practicing teamwork, curiosity, and problem solving' },
    ],
    correct: 'c',
  },
];

export const ReadingChallengeHouseCupPanel: React.FC<ReadingChallengeHouseCupPanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  studentGrade = 'Grade 7 - Section B',
  onNotify,
}) => {
  const [logs, setLogs] = useState<ReadingChallengeLog[]>(getStoredReadingLogs);
  const libraryBooks = useMemo(() => getStoredLibraryBooks(), []);
  const assignedHouse = getStudentHouse(actorId);

  const [selectedBookTitle, setSelectedBookTitle] = useState<string>(
    libraryBooks[0]?.title || 'Seenaa fi Aadaa Oromoo (Oromia Heritage Reader)'
  );
  const [customBookTitle, setCustomBookTitle] = useState<string>('');
  const [pagesRead, setPagesRead] = useState<number>(30);
  const [selectedHouse, setSelectedHouse] = useState<ChilimoHouseName>(assignedHouse);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({
    0: 'a',
    1: 'b',
    2: 'c',
  });
  const [bonusNote, setBonusNote] = useState<Record<string, string>>({});
  const [houseFilter, setHouseFilter] = useState<'all' | ChilimoHouseName>('all');

  useEffect(() => {
    const sync = () => setLogs(getStoredReadingLogs());
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const leaderboard = useMemo(() => {
    const map: Record<ChilimoHouseName, { house: ChilimoHouseName; points: number; pages: number; books: number }> = {
      Odaa: { house: 'Odaa', points: 0, pages: 0, books: 0 },
      Chilimo: { house: 'Chilimo', points: 0, pages: 0, books: 0 },
      Burayu: { house: 'Burayu', points: 0, pages: 0, books: 0 },
      Gibe: { house: 'Gibe', points: 0, pages: 0, books: 0 },
    };
    logs.forEach((l) => {
      if (map[l.house]) {
        map[l.house].points += l.pointsAwarded;
        map[l.house].pages += l.pagesRead;
        map[l.house].books += 1;
      }
    });
    return CHILIMO_HOUSES.map((h) => map[h]).sort((a, b) => b.points - a.points);
  }, [logs]);

  const maxPoints = Math.max(100, leaderboard[0]?.points || 100);

  const handleLogReading = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customBookTitle.trim() || selectedBookTitle;
    const bookObj = libraryBooks.find((b) => b.title === title);
    const correctCount = QUIZ_BANK.filter((q, i) => quizAnswers[i] === q.correct).length;
    const quizScorePercent = Math.round((correctCount / QUIZ_BANK.length) * 100);

    const created = submitReadingChallengeLog({
      studentId: actorId,
      studentName: actorName,
      gradeLevel: studentGrade,
      house: selectedHouse,
      bookTitle: title,
      bookCategory: bookObj?.category || 'General Reading',
      pagesRead: Math.max(5, Number(pagesRead) || 10),
      quizScorePercent,
    });
    setCustomBookTitle('');
    onNotify(`${created.house} House +${created.pointsAwarded} pts (${created.bookTitle})`);
  };

  const handleVerifyBonus = (logId: string, bonus: number) => {
    const res = verifyAndBonusReadingLog(logId, bonus, bonusNote[logId] || 'Excellent comprehension summary!');
    if (!res) return;
    onNotify(`${res.studentName} (+${bonus} bonus -> ${res.house})`);
  };

  const visibleLogs = useMemo(
    () => (houseFilter === 'all' ? logs : logs.filter((l) => l.house === houseFilter)),
    [logs, houseFilter]
  );

  const titleText =
    currentLang === 'om'
      ? 'Dorgommii Dubbisa Kitaabaa & Waancaa Garee (House Cup)'
      : currentLang === 'am'
      ? 'የንባብ ውድድር እና የቤቶች ዋንጫ (Reading House Cup)'
      : 'Reading Challenge & House Cup Leaderboard';

  return (
    <div className="space-y-6">
      {/* Leaderboard Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                <Trophy className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0f1e36]">{titleText}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {currentLang === 'om'
                ? 'Barattoonni kitaaba dubbisanii qormaata hubannoo yoo darban qabxii garee (Odaa, Chilimo, Burayu, Gibe) argatu.'
                : 'Log books read, complete a quick comprehension check, and climb the 4-House Cup standings.'}
            </p>
          </div>
          {viewerRole === 'student' && (
            <div className="px-3.5 py-2 rounded-xl bg-[#0f1e36] text-white text-xs font-bold">
              {currentLang === 'om' ? 'Garee Koo:' : 'My House:'}{' '}
              <span className="text-amber-400">{assignedHouse}</span>
            </div>
          )}
        </div>

        {/* 4 House Standings Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
          {leaderboard.map((entry, rankIdx) => {
            const meta = HOUSE_META[entry.house];
            const widthPct = Math.round((entry.points / maxPoints) * 100);
            return (
              <div key={entry.house} className={`rounded-xl border p-4 ${meta.accent}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase">#{rankIdx + 1} • {entry.house}</span>
                  <Award className="w-4 h-4 opacity-80" />
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums mt-1">
                  {entry.points} <span className="text-xs font-sans font-semibold">pts</span>
                </div>
                <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden mt-2">
                  <div className={`h-full ${meta.bar}`} style={{ width: `${widthPct}%` }} />
                </div>
                <div className="flex justify-between text-[11px] font-semibold mt-2 opacity-80 tabular-nums">
                  <span>{entry.books} books</span>
                  <span>{entry.pages} pages</span>
                </div>
                <div className="text-[10px] mt-1 opacity-75">
                  {currentLang === 'om' ? meta.mottoOm : meta.mottoEn}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Student Book Log + 3-Question Comprehension Check */}
      {(viewerRole === 'student' || viewerRole === 'teacher') && (
        <form
          onSubmit={handleLogReading}
          className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#0f1e36]">
            <BookOpen className="w-4 h-4 text-amber-600" />
            <span>
              {currentLang === 'om'
                ? 'Dubbisa Kitaabaa Galmeessi & Qormaata Hubannoo Hojjedhu'
                : 'Log Reading Session & Comprehension Check'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {currentLang === 'om' ? 'Kitaaba Mana Kitaabaa Filadhu' : 'Select Library Book'}
              </label>
              <select
                value={selectedBookTitle}
                onChange={(e) => setSelectedBookTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium"
              >
                {libraryBooks.map((b) => (
                  <option key={b.id} value={b.title}>
                    {b.title} ({b.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {currentLang === 'om' ? 'Garee (House)' : 'House'}
              </label>
              <select
                value={selectedHouse}
                onChange={(e) => setSelectedHouse(e.target.value as ChilimoHouseName)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold"
              >
                {CHILIMO_HOUSES.map((h) => (
                  <option key={h} value={h}>
                    {h} House
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {currentLang === 'om' ? 'Fuula Dubbifte (Pages)' : 'Pages Read'}
              </label>
              <input
                type="number"
                min={5}
                max={400}
                value={pagesRead}
                onChange={(e) => setPagesRead(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
          </div>

          <input
            type="text"
            value={customBookTitle}
            onChange={(e) => setCustomBookTitle(e.target.value)}
            placeholder={
              currentLang === 'om'
                ? 'Ykn maqaa kitaaba biraa dubbifte barreessi (Optional)...'
                : 'Or type another book title (optional)...'
            }
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {QUIZ_BANK.map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-[11px] font-bold text-slate-800">
                  {currentLang === 'om' ? item.qOm : currentLang === 'am' ? item.qAm : item.qEn}
                </div>
                <div className="space-y-1.5">
                  {item.options.map((opt) => (
                    <label key={opt.id} className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        name={`reading_q_${idx}`}
                        checked={quizAnswers[idx] === opt.id}
                        onChange={() => setQuizAnswers((prev) => ({ ...prev, [idx]: opt.id }))}
                        className="mt-0.5"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white text-xs font-bold rounded-lg transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>
                {currentLang === 'om'
                  ? 'Galmeessi & Qabxii Garee Dabali'
                  : 'Submit Reading Log & Earn House Points'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Activity Feed & Teacher Verification */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-sm font-bold text-[#0f1e36]">
            {currentLang === 'om' ? 'Galmee Dubbisa Barattootaa' : 'Recent House Reading Logs'}
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...CHILIMO_HOUSES] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHouseFilter(h)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  houseFilter === h
                    ? 'bg-[#0f1e36] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {h === 'all' ? 'All Houses' : h}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">House</th>
                <th className="py-3 px-4">Book &amp; Category</th>
                <th className="py-3 px-4 text-right">Pages</th>
                <th className="py-3 px-4 text-right">Quiz</th>
                <th className="py-3 px-4 text-right">Points</th>
                <th className="py-3 px-4 text-right">Verify / Bonus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{log.studentName}</div>
                    <div className="text-[11px] text-slate-500">{log.gradeLevel}</div>
                  </td>
                  <td className="py-3 px-4 font-bold text-[#0f1e36]">{log.house}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-800">{log.bookTitle}</div>
                    <div className="text-[11px] text-slate-500">{log.bookCategory} • {log.loggedAt}</div>
                    {log.teacherNote && <div className="text-[11px] text-emerald-700 mt-0.5">{log.teacherNote}</div>}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">{log.pagesRead}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-800">
                    {log.quizScorePercent}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-amber-700">
                    +{log.pointsAwarded}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {viewerRole === 'teacher' || viewerRole === 'admin' ? (
                      log.verifiedByTeacher ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="text"
                            value={bonusNote[log.id] || ''}
                            onChange={(e) =>
                              setBonusNote((prev) => ({ ...prev, [log.id]: e.target.value }))
                            }
                            placeholder="Note..."
                            className="px-2 py-1 text-[11px] border border-slate-200 rounded w-28"
                          />
                          <button
                            type="button"
                            onClick={() => handleVerifyBonus(log.id, 10)}
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Verify +10
                          </button>
                        </div>
                      )
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        {log.verifiedByTeacher ? 'Verified' : 'Pending'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
