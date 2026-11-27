import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Language } from '../types';
import { translations } from '../translations';
import { OnlineAdmissionHubSection } from './OnlineAdmissionHubSection';

interface AdmissionRegistrationViewProps {
  currentLang: Language;
  onBack: () => void;
  onSuccess: (code: string) => void;
}

export const AdmissionRegistrationView: React.FC<AdmissionRegistrationViewProps> = ({
  currentLang,
  onBack,
  onSuccess,
}) => {
  const t = translations[currentLang];

  return (
    <div className="py-10 sm:py-12 bg-slate-50 min-h-[85vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0f1e36] mb-5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToHome}</span>
        </button>

        <OnlineAdmissionHubSection
          currentLang={currentLang}
          mode="standalone"
          onTrackCode={onSuccess}
          onBack={onBack}
        />
      </div>
    </div>
  );
};
