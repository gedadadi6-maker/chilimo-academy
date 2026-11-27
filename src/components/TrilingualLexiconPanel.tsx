import React, { useMemo, useState } from 'react';
import {
  Languages,
  Volume2,
  Plus,
  Trash2,
  RotateCw,
  CheckCircle2,
  Search
} from 'lucide-react';
import { Language, StudyLexiconCard, UserRole } from '../types';
import {
  addLexiconCard,
  deleteLexiconCard,
  getStoredLexiconCards
} from '../data/mockData';

interface TrilingualLexiconPanelProps {
  currentLang: Language;
  viewerRole: UserRole;
  viewerName: string;
  onNotify?: (msg: string) => void;
}

export const TrilingualLexiconPanel: React.FC<TrilingualLexiconPanelProps> = ({
  currentLang,
  viewerRole,
  viewerName,
  onNotify
}) => {
  const isStaff = viewerRole === 'admin' || viewerRole === 'teacher';
  const [cards, setCards] = useState<StudyLexiconCard[]>(() => getStoredLexiconCards());
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [masteredIds, setMasteredIds] = useState<Record<string, boolean>>({});

  // Staff new card form
  const [showAddForm, setShowAddForm] = useState(false);
  const [termOm, setTermOm] = useState('');
  const [termEn, setTermEn] = useState('');
  const [termAm, setTermAm] = useState('');
  const [subject, setSubject] = useState('General Science');
  const [gradeLevel, setGradeLevel] = useState('Grade 7');
  const [pronHint, setPronHint] = useState('');
  const [exampleOm, setExampleOm] = useState('');

  const subjects = useMemo(() => {
    const uniq = Array.from(new Set(cards.map((c) => c.subject)));
    return ['all', ...uniq];
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (subjectFilter !== 'all' && c.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        c.termOm.toLowerCase().includes(q) ||
        c.termEn.toLowerCase().includes(q) ||
        c.termAm.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q)
      );
    });
  }, [cards, search, subjectFilter]);

  const speakTerm = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        utter.rate = 0.92;
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // Fallback chime below
      }
    }
    onNotify?.(`Pronunciation: ${text}`);
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termOm.trim() || !termEn.trim()) return;
    const updated = addLexiconCard({
      gradeLevel,
      subject,
      termOm: termOm.trim(),
      termEn: termEn.trim(),
      termAm: termAm.trim() || '—',
      pronunciationHint: pronHint.trim() || termOm.trim().toLowerCase(),
      exampleSentenceOm: exampleOm.trim() || `${termOm.trim()} barnoota ${subject} keessatti argama.`,
      createdBy: viewerName
    });
    setCards(updated);
    setTermOm('');
    setTermEn('');
    setTermAm('');
    setPronHint('');
    setExampleOm('');
    setShowAddForm(false);
    onNotify?.('Jechi haaraan kuusaa barnootaa afaan sadiitti dabalameera!');
  };

  const masteredCount = Object.values(masteredIds).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#0f1e36] flex items-center gap-2">
            <Languages className="w-5 h-5 text-amber-600" />
            <span>
              {currentLang === 'om'
                ? 'Galmee Jechootaa Afaan Sadii & Flashcards (Oromoo · English · አማርኛ)'
                : 'Trilingual Study Lexicon & Audio Flashcards'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {cards.length} Terms · {masteredCount} Mastered in Session · Tap any card to flip
          </p>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Add Vocabulary Card</span>
          </button>
        )}
      </div>

      {isStaff && showAddForm && (
        <form
          onSubmit={handleAddCard}
          className="bg-white rounded-xl border border-slate-300 p-5 space-y-4"
        >
          <h4 className="font-bold text-sm text-[#0f1e36]">Add Trilingual Curriculum Card</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Afaan Oromoo Term
              </label>
              <input
                type="text"
                required
                value={termOm}
                onChange={(e) => setTermOm(e.target.value)}
                placeholder="e.g., Anniisaa Aduu"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                English Term
              </label>
              <input
                type="text"
                required
                value={termEn}
                onChange={(e) => setTermEn(e.target.value)}
                placeholder="e.g., Solar Energy"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Amharic Term (አማርኛ)
              </label>
              <input
                type="text"
                value={termAm}
                onChange={(e) => setTermAm(e.target.value)}
                placeholder="e.g., የፀሐይ ኃይል"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Grade Level</label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {['KG 1', 'KG 2', 'KG 3', 'Grade 1', 'Grade 4', 'Grade 6', 'Grade 7', 'Grade 8'].map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Pronunciation Hint
              </label>
              <input
                type="text"
                value={pronHint}
                onChange={(e) => setPronHint(e.target.value)}
                placeholder="so-lar en-er-jee"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Example Sentence (Afaan Oromoo)
            </label>
            <input
              type="text"
              value={exampleOm}
              onChange={(e) => setExampleOm(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold bg-[#0f1e36] text-white rounded-lg cursor-pointer"
            >
              Save Card
            </button>
          </div>
        </form>
      )}

      {/* Search & Subject Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Oromoo, English, or Amharic..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {subjects.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubjectFilter(sub)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                subjectFilter === sub
                  ? 'bg-white text-[#0f1e36] shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {sub === 'all' ? 'All Subjects' : sub}
            </button>
          ))}
        </div>
      </div>

      {/* Flashcards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCards.map((card) => {
          const isFlipped = !!flippedIds[card.id];
          const isMastered = !!masteredIds[card.id];

          return (
            <div
              key={card.id}
              onClick={() => setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))}
              className={`rounded-xl border p-5 flex flex-col justify-between min-h-[220px] cursor-pointer transition-colors ${
                isFlipped
                  ? 'bg-[#0f1e36] text-white border-[#0f1e36]'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className={isFlipped ? 'text-amber-300' : 'text-slate-500'}>
                    {card.gradeLevel} · {card.subject}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCw className="w-3 h-3" />
                    <span>{isFlipped ? 'Back' : 'Flip'}</span>
                  </span>
                </div>

                {!isFlipped ? (
                  <div className="mt-4 space-y-2">
                    <h4 className="font-serif text-lg font-bold text-[#0f1e36]">{card.termOm}</h4>
                    <div className="text-sm font-semibold text-amber-800">{card.termEn}</div>
                    <div className="text-xs text-slate-600">{card.termAm}</div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    <div className="text-xs font-mono text-amber-300">
                      /{card.pronunciationHint}/
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {card.exampleSentenceOm}
                    </p>
                    <div className="text-[11px] text-slate-400">
                      Added by {card.createdBy}
                    </div>
                  </div>
                )}
              </div>

              <div
                className={`pt-3 mt-4 border-t flex items-center justify-between gap-2 ${
                  isFlipped ? 'border-slate-700' : 'border-slate-100'
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => speakTerm(card.termEn)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    isFlipped
                      ? 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Listen</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setMasteredIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      isMastered
                        ? 'bg-emerald-600 text-white'
                        : isFlipped
                        ? 'bg-slate-800 text-slate-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isMastered ? 'Mastered' : 'Mark Learned'}</span>
                  </button>

                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => {
                        setCards(deleteLexiconCard(card.id));
                        onNotify?.('Kaardiin jecha haqameera.');
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Delete Card"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
