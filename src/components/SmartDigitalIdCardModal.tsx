import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  QrCode,
  CheckCircle2,
  Camera,
  RefreshCw,
  Clock,
  Search,
  Check,
  CreditCard,
  Upload,
  VideoOff,
  Edit3,
  Plus,
  ImagePlus,
  Users,
  Save
} from 'lucide-react';
import jsQR from 'jsqr';
import { SmartDigitalIdCard, GateScanLog } from '../types';
import {
  getAllSyncedIdCards,
  getStoredGateScanLogs,
  recordGateScan,
  appendSecurityAuditLog,
  CHILIMO_INFO,
  getStoredBills,
  updateIdCardPhotoAndInfo,
  refreshIdCardFromRecords,
  saveIdCard,
  buildIdQrPayload
} from '../data/mockData';
import { readAndCompressUpload } from '../utils/imageUpload';
import { DigitalIDCard } from './DigitalIDCard';

interface SmartDigitalIdCardModalProps {
  onClose: () => void;
  defaultHolderId?: string;
  allowGateScanner?: boolean;
}

const CardPortrait: React.FC<{
  photoUrl?: string;
  fullName: string;
  className?: string;
}> = ({ photoUrl, fullName, className = 'w-20 h-24 rounded-xl' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (!photoUrl || failed) {
    return (
      <div
        className={`${className} bg-[#183059] border-2 border-amber-400 flex flex-col items-center justify-center text-amber-300 font-serif font-bold select-none shrink-0`}
        title={fullName}
      >
        <span className="text-lg tracking-wide">{initials || 'CA'}</span>
        <span className="text-[8px] font-sans text-slate-300 mt-0.5 uppercase tracking-wider">No Photo</span>
      </div>
    );
  }

  return (
    <img
      src={photoUrl}
      alt={fullName}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover border-2 border-amber-400 shadow-md shrink-0 bg-slate-800`}
    />
  );
};

export const SmartDigitalIdCardModal: React.FC<SmartDigitalIdCardModalProps> = ({
  onClose,
  defaultHolderId = '151',
  allowGateScanner = true
}) => {
  const [cards, setCards] = useState<SmartDigitalIdCard[]>(() => getAllSyncedIdCards());
  const [selectedHolderId, setSelectedHolderId] = useState<string>(defaultHolderId);
  const [activeTab, setActiveTab] = useState<'card_view' | 'gate_scanner' | 'scan_logs'>('card_view');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'teacher' | 'staff'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);

  // Edit & New ID form state
  const [showEditPanel, setShowEditPanel] = useState<boolean>(false);
  const [editDraft, setEditDraft] = useState<Partial<SmartDigitalIdCard>>({});
  const [showNewIdForm, setShowNewIdForm] = useState<boolean>(false);
  const [newPersonName, setNewPersonName] = useState<string>('');
  const [newPersonId, setNewPersonId] = useState<string>('');
  const [newPersonType, setNewPersonType] = useState<'student' | 'teacher' | 'staff'>('student');
  const [newPersonDept, setNewPersonDept] = useState<string>('Grade 1 - Section A');
  const [newPersonPhone, setNewPersonPhone] = useState<string>('0912305111');
  const [newPersonBlood, setNewPersonBlood] = useState<string>('O+');
  const [newPersonPhoto, setNewPersonPhoto] = useState<string>('');

  // Scanner Terminal State
  const [scanInput, setScanInput] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scannedResult, setScannedResult] = useState<{
    card: SmartDigitalIdCard;
    clearedPayment: boolean;
    timestamp: string;
    gateMessage: string;
  } | null>(null);
  const [gateLogs, setGateLogs] = useState<GateScanLog[]>(() => getStoredGateScanLogs());
  const [selectedGate, setSelectedGate] = useState<string>('Main Campus Gate A (Burayu)');
  const [toast, setToast] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDecodedRef = useRef<{ value: string; time: number }>({ value: '', time: 0 });

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    setSelectedHolderId(defaultHolderId);
  }, [defaultHolderId]);

  useEffect(() => {
    const refreshList = () => {
      setCards(getAllSyncedIdCards());
      setGateLogs(getStoredGateScanLogs());
    };
    window.addEventListener('chilimo:data-updated', refreshList);
    return () => window.removeEventListener('chilimo:data-updated', refreshList);
  }, []);

  const currentCard =
    cards.find((c) => c.holderId === selectedHolderId || c.employeeCode === selectedHolderId) ||
    cards[0];

  useEffect(() => {
    if (currentCard) {
      setEditDraft({
        fullName: currentCard.fullName,
        role: currentCard.role,
        gradeOrDept: currentCard.gradeOrDept,
        bloodType: currentCard.bloodType,
        emergencyPhone: currentCard.emergencyPhone,
        parentGuardianName: currentCard.parentGuardianName || '',
        busRouteTitle: currentCard.busRouteTitle || '',
        nationalOrRegionalId: currentCard.nationalOrRegionalId || '',
        expiryDate: currentCard.expiryDate,
        status: currentCard.status
      });
    }
  }, [currentCard?.holderId, currentCard?.fullName, currentCard?.bloodType, currentCard?.photoUrl]);

  const stopLiveCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopLiveCamera();
  }, []);

  useEffect(() => {
    if (activeTab !== 'gate_scanner') {
      stopLiveCamera();
    }
  }, [activeTab]);

  const processCardPhotoFile = async (file: File) => {
    if (!currentCard) return;
    if (!file.type.startsWith('image/')) {
      showNotice('Maaloo faayila suuraa (JPG/PNG) qofa filadhaa.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const { dataUrl } = await readAndCompressUpload(file, 480, 0.82);
      const updated = updateIdCardPhotoAndInfo(
        currentCard.holderId,
        { photoUrl: dataUrl },
        currentCard
      );
      setCards(getAllSyncedIdCards());
      setSelectedHolderId(updated.holderId);
      showNotice(`Suuraan ${updated.fullName} milkaa'inaan olkaa'ameera! (Photo uploaded & saved)`);
    } catch (err: any) {
      showNotice(err?.message || 'Suuraa olkaa’uun hin milkoofne.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUploadCardPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processCardPhotoFile(file);
  };

  const handleUploadNewPersonPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const { dataUrl } = await readAndCompressUpload(file, 480, 0.82);
      setNewPersonPhoto(dataUrl);
    } catch {
      showNotice('Suuraa dubbisuun hin danda’amne.');
    }
  };

  const handleSyncFromSchoolRecords = () => {
    if (!currentCard) return;
    const synced = refreshIdCardFromRecords(currentCard.holderId);
    setCards(getAllSyncedIdCards());
    if (synced) {
      showNotice(`Odeeffannoon ${synced.fullName} sirraa haaraa fudhatameera.`);
    }
  };

  const handleSaveCardEdits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCard) return;
    const updated = updateIdCardPhotoAndInfo(
      currentCard.holderId,
      {
        fullName: editDraft.fullName?.trim() || currentCard.fullName,
        role: editDraft.role?.trim() || currentCard.role,
        gradeOrDept: editDraft.gradeOrDept?.trim() || currentCard.gradeOrDept,
        bloodType: editDraft.bloodType || currentCard.bloodType,
        emergencyPhone: editDraft.emergencyPhone?.trim() || currentCard.emergencyPhone,
        parentGuardianName: editDraft.parentGuardianName?.trim() || undefined,
        busRouteTitle: editDraft.busRouteTitle?.trim() || undefined,
        nationalOrRegionalId: editDraft.nationalOrRegionalId?.trim() || undefined,
        expiryDate: editDraft.expiryDate || currentCard.expiryDate,
        status: (editDraft.status as SmartDigitalIdCard['status']) || currentCard.status
      },
      currentCard
    );
    setCards(getAllSyncedIdCards());
    setSelectedHolderId(updated.holderId);
    setShowEditPanel(false);
    showNotice(`Kaardiin Fuuldura & Duuba ${updated.fullName} haaromfameera!`);
  };

  const handleCreateCustomId = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPersonName.trim()) return;
    const holderId =
      newPersonId.trim() ||
      `${newPersonType === 'student' ? 'STU' : newPersonType === 'teacher' ? 'TCH' : 'STF'}-${Math.floor(
        100 + Math.random() * 899
      )}`;
    const newCard: SmartDigitalIdCard = {
      id: `IDC-${holderId}`,
      cardType: newPersonType,
      holderId,
      fullName: newPersonName.trim(),
      role:
        newPersonType === 'student'
          ? 'Barataa (Student)'
          : newPersonType === 'teacher'
          ? 'Barsiisaa (Teacher)'
          : 'Hojjataa (School Staff)',
      gradeOrDept: newPersonDept.trim() || 'Burayu Main Campus',
      academicYear: '2025/2026 (2018 A.L.I)',
      bloodType: newPersonBlood,
      emergencyPhone: newPersonPhone.trim() || CHILIMO_INFO.phone,
      barcodeNumber: `CHA-2026-${holderId}`,
      qrPayload: '',
      issueDate: new Date().toISOString().split('T')[0],
      expiryDate: newPersonType === 'student' ? '2026-07-30' : '2028-08-31',
      status: 'valid',
      photoUrl: newPersonPhoto,
      nationalOrRegionalId: `ORO-BUR-${holderId}`
    };
    newCard.qrPayload = buildIdQrPayload(newCard);
    saveIdCard(newCard);
    setCards(getAllSyncedIdCards());
    setSelectedHolderId(newCard.holderId);
    setNewPersonName('');
    setNewPersonId('');
    setNewPersonPhoto('');
    setShowNewIdForm(false);
    showNotice(`Kaardiin haaraan ${newCard.fullName} qophaa'eera!`);
  };

  // Handle Scanning an ID (supports direct ID, barcode, name, or decoded QR payload)
  const handleScanId = (idOrBarcode: string) => {
    setIsScanning(true);
    setTimeout(() => {
      const trimmed = idOrBarcode.trim();
      const matched = cards.find(
        (c) =>
          c.holderId.toLowerCase() === trimmed.toLowerCase() ||
          c.barcodeNumber.toLowerCase() === trimmed.toLowerCase() ||
          c.qrPayload.toLowerCase() === trimmed.toLowerCase() ||
          (trimmed.length >= 2 && trimmed.toLowerCase().includes(c.holderId.toLowerCase())) ||
          c.fullName.toLowerCase().includes(trimmed.toLowerCase())
      );

      if (matched) {
        const bills = getStoredBills().filter((b) => b.studentId === matched.holderId);
        const hasUnpaid = bills.some((b) => b.status === 'unpaid');
        const clearanceStatus = hasUnpaid ? 'fee_due' : 'cleared';

        recordGateScan({
          cardHolderId: matched.holderId,
          cardHolderName: matched.fullName,
          role: matched.role,
          gradeOrDept: matched.gradeOrDept,
          scanType: 'gate_entry',
          gateLocation: selectedGate,
          status: 'granted',
          notes: hasUnpaid
            ? 'Seensa Eeyyamame - Kaffaltiin Eeggachaa Jira'
            : 'Seensa Eeyyamame - Qulqulluu (Verified)',
          paymentClearance: clearanceStatus
        });

        appendSecurityAuditLog({
          actorId: matched.holderId,
          actorName: matched.fullName,
          actorRole: matched.role,
          category: 'gate_security',
          action: 'QR_GATE_CHECKIN',
          details: `${selectedGate} · Clearance: ${clearanceStatus}`
        });

        setScannedResult({
          card: matched,
          clearedPayment: !hasUnpaid,
          timestamp: new Date().toLocaleTimeString(),
          gateMessage: `Eeyyama Seensaa Mirkanaa'e: ${matched.fullName} (${matched.role})`
        });

        setGateLogs(getStoredGateScanLogs());
        showNotice(`QR Iskaan Ta'e: ${matched.fullName} - Seensa Eeyyamame!`);
      } else {
        setScannedResult(null);
        showNotice(`Waraqaan Eenyummaa hin argamne: "${idOrBarcode}". Irra deebi'aa yaalaa.`);
      }
      setIsScanning(false);
    }, 250);
  };

  const startLiveCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Browser does not support camera access here. Use manual ID input or QR image upload below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert'
            });
            if (decoded?.data) {
              const now = Date.now();
              if (
                decoded.data !== lastDecodedRef.current.value ||
                now - lastDecodedRef.current.time > 3000
              ) {
                lastDecodedRef.current = { value: decoded.data, time: now };
                setScanInput(decoded.data);
                handleScanId(decoded.data);
              }
            }
          }
        }
        if (streamRef.current) {
          rafRef.current = requestAnimationFrame(scanFrame);
        }
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err: any) {
      setCameraError(err?.message || 'Camera permission denied or unavailable on this device.');
      stopLiveCamera();
    }
  };

  const handleDecodeQrImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCameraError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(data.data, data.width, data.height);
        if (code?.data) {
          setScanInput(code.data);
          handleScanId(code.data);
        } else {
          setCameraError('No readable QR code found inside the selected image.');
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const counts = {
    all: cards.length,
    student: cards.filter((c) => c.cardType === 'student').length,
    teacher: cards.filter((c) => c.cardType === 'teacher').length,
    staff: cards.filter((c) => c.cardType === 'staff').length
  };

  const filteredCards = cards.filter((c) => {
    const matchesRole = roleFilter === 'all' || c.cardType === roleFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.fullName.toLowerCase().includes(q) ||
      c.holderId.toLowerCase().includes(q) ||
      c.gradeOrDept.toLowerCase().includes(q) ||
      (c.employeeCode || '').toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[94vh] flex flex-col justify-between overflow-y-auto print:shadow-none print:border-none print:max-h-none print:p-0">
        {/* Toast */}
        {toast && (
          <div className="print:hidden fixed top-6 right-6 z-50 bg-[#0f1e36] text-white px-4 py-3 rounded-2xl shadow-xl border border-amber-400 flex items-center gap-2 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Modal Top Header */}
        <div className="print:hidden flex flex-wrap items-center justify-between pb-4 border-b border-slate-100 gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 rounded-2xl shadow-sm">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#0f1e36]">
                Kaardii Eenyummaa Barattootaa & Hojjettoota Hundaa (Front & Back ID Studio)
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Suuraa Upload Godhi · Odeeffannoo Mana Barumsaa Fudhi · Fuuldura & Duuba (CR80 PVC Ready)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-[#0f1e36] hover:bg-[#193055] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>Fuuldura & Duuba Maxxansi (Print)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close ID Card Modal"
              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="print:hidden flex flex-wrap gap-2 pt-3 border-b border-slate-100 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('card_view')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              activeTab === 'card_view'
                ? 'bg-[#0f1e36] text-white shadow-md'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <CreditCard className={`w-4 h-4 ${activeTab === 'card_view' ? 'text-amber-400' : 'text-slate-400'}`} />
            <span>Kaardii Fuuldura & Duuba ({cards.length})</span>
          </button>

          {allowGateScanner && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('gate_scanner')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'gate_scanner'
                    ? 'bg-[#0f1e36] text-white shadow-md'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Camera className={`w-4 h-4 ${activeTab === 'gate_scanner' ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>Iskanera Balbala Seensaa (Gate QR Scanner)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('scan_logs')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'scan_logs'
                    ? 'bg-[#0f1e36] text-white shadow-md'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Clock className={`w-4 h-4 ${activeTab === 'scan_logs' ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>Galmee Seensaa Guyyaa ({gateLogs.length})</span>
              </button>
            </>
          )}
        </div>

        {/* TAB 1: ID CARD DISPLAY & STUDIO (FRONT & BACK FOR ALL STUDENTS & STAFF) */}
        {activeTab === 'card_view' && currentCard && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 print:block">
            {/* Left Column: Unified Roster (Students, Teachers, Staff) */}
            <div className="lg:col-span-4 space-y-3 print:hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Barataa ykn Hojjataa barbaadaa..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewIdForm(!showNewIdForm)}
                  className="px-2.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  title="Kaardii nama haaraa uumi"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Haaraa</span>
                </button>
              </div>

              {/* Filter Tabs */}
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl text-[11px] font-bold">
                {(
                  [
                    { id: 'all', label: `Hunda (${counts.all})` },
                    { id: 'student', label: `Barataa (${counts.student})` },
                    { id: 'teacher', label: `Barsiisaa (${counts.teacher})` },
                    { id: 'staff', label: `Hojjataa (${counts.staff})` }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRoleFilter(f.id)}
                    className={`py-1.5 px-1 rounded-lg transition cursor-pointer truncate ${
                      roleFilter === f.id
                        ? 'bg-[#0f1e36] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Quick Create Custom ID Card Form */}
              {showNewIdForm && (
                <form
                  onSubmit={handleCreateCustomId}
                  className="p-3 bg-amber-50/70 border border-amber-200 rounded-2xl space-y-2 text-xs"
                >
                  <div className="font-bold text-[#0f1e36] flex items-center justify-between">
                    <span>Kaardii Haaraa Uumi (Custom ID)</span>
                    <button
                      type="button"
                      onClick={() => setShowNewIdForm(false)}
                      className="text-slate-500 hover:text-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={newPersonName}
                    onChange={(e) => setNewPersonName(e.target.value)}
                    placeholder="Maqaa Guutuu *"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newPersonType}
                      onChange={(e) => setNewPersonType(e.target.value as any)}
                      className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                    >
                      <option value="student">Barataa (Student)</option>
                      <option value="teacher">Barsiisaa (Teacher)</option>
                      <option value="staff">Hojjataa (Staff)</option>
                    </select>
                    <input
                      type="text"
                      value={newPersonId}
                      onChange={(e) => setNewPersonId(e.target.value)}
                      placeholder="ID (Optional)"
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newPersonDept}
                      onChange={(e) => setNewPersonDept(e.target.value)}
                      placeholder="Kutaa / Waajjira"
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                    <input
                      type="text"
                      value={newPersonPhone}
                      onChange={(e) => setNewPersonPhone(e.target.value)}
                      placeholder="Bilbila"
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1">
                      <ImagePlus className="w-3.5 h-3.5 text-amber-600" />
                      <span>{newPersonPhoto ? 'Suuraan Filatame ✓' : 'Suuraa Filadhu'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadNewPersonPhoto}
                        className="hidden"
                      />
                    </label>
                    <select
                      value={newPersonBlood}
                      onChange={(e) => setNewPersonBlood(e.target.value)}
                      className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                    >
                      {['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'].map((b) => (
                        <option key={b} value={b}>
                          Blood: {b}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-[#0f1e36] text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      Uumi
                    </button>
                  </div>
                </form>
              )}

              {/* Roster Cards */}
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {filteredCards.length === 0 ? (
                  <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
                    <Users className="w-6 h-6 text-slate-300 mx-auto mb-1" />
                    Miseensi barbaaddan hin argamne.
                  </div>
                ) : (
                  filteredCards.map((c) => {
                    const isSelected = c.holderId === currentCard.holderId;
                    const hasPhoto = Boolean(c.photoUrl);
                    return (
                      <button
                        type="button"
                        key={`${c.id}-${c.holderId}`}
                        onClick={() => setSelectedHolderId(c.holderId)}
                        className={`w-full text-left p-2.5 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#0f1e36] text-white border-[#0f1e36] shadow-md'
                            : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CardPortrait
                            photoUrl={c.photoUrl}
                            fullName={c.fullName}
                            className="w-10 h-10 rounded-xl"
                          />
                          <div className="min-w-0">
                            <h4 className="font-bold text-xs truncate">{c.fullName}</h4>
                            <span
                              className={`text-[10px] block truncate ${
                                isSelected ? 'text-amber-300' : 'text-slate-500'
                              }`}
                            >
                              ID: {c.holderId} · {c.gradeOrDept}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`text-[10px] font-bold uppercase block ${
                              isSelected ? 'text-amber-300' : 'text-slate-600'
                            }`}
                          >
                            {c.cardType}
                          </span>
                          <span
                            className={`text-[9px] ${
                              hasPhoto
                                ? isSelected
                                  ? 'text-emerald-300'
                                  : 'text-emerald-700'
                                : isSelected
                                ? 'text-rose-300'
                                : 'text-amber-700'
                            }`}
                          >
                            {hasPhoto ? 'Suuraa Qaba' : 'Suuraa Hin Qabu'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {allowGateScanner && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('gate_scanner');
                    handleScanId(currentCard.holderId);
                  }}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Kaardii Kanaan Balbalarra Iskaan Godhi</span>
                </button>
              )}
            </div>

            {/* Right Column: Front & Back Card Preview + Photo Upload + School Info Editor */}
            <div className="lg:col-span-8 flex flex-col justify-between bg-slate-50 p-4 sm:p-6 rounded-3xl border border-slate-200 print:bg-white print:border-none print:p-0 space-y-5">
              {/* Action Toolbar */}
              <div className="print:hidden flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs">
                <div className="text-xs font-bold text-[#0f1e36] px-1">
                  {currentCard.fullName} <span className="font-mono text-slate-500">({currentCard.holderId})</span>
                </div>

                {/* Photo Upload + Data Pull + Edit Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <ImagePlus className="w-4 h-4" />
                    <span>{uploadingPhoto ? 'Fe’aa jira...' : 'Suuraa Upload Godhi'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadCardPhoto}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleSyncFromSchoolRecords}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Odeeffannoo galmee barataa/hojjataa sirraa haaraa fudhi"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Odeeffannoo Fudhi</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowEditPanel(!showEditPanel)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap border ${
                      showEditPanel
                        ? 'bg-[#0f1e36] text-white border-[#0f1e36]'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Gulaali (Edit Info)</span>
                  </button>
                </div>
              </div>

              {/* Dynamic DigitalIDCard with Front/Back Preview + Download-as-PNG */}
              <DigitalIDCard
                name={currentCard.fullName}
                role={currentCard.role}
                profilePicture={currentCard.photoUrl}
                idNumber={currentCard.holderId}
                departmentOrGrade={currentCard.gradeOrDept}
                academicYear={currentCard.academicYear}
                bloodType={currentCard.bloodType}
                emergencyPhone={currentCard.emergencyPhone}
                guardianOrCode={currentCard.parentGuardianName || currentCard.employeeCode}
                busRoute={currentCard.busRouteTitle}
                barcodeNumber={currentCard.barcodeNumber}
                nationalId={currentCard.nationalOrRegionalId}
                issueDate={currentCard.issueDate}
                expiryDate={currentCard.expiryDate}
                status={currentCard.status}
                cardType={currentCard.cardType}
                initialSide="both"
                onPhotoUpload={(file) => processCardPhotoFile(file)}
              />

              {/* Inline ID Info Editor */}
              {showEditPanel && (
                <form
                  onSubmit={handleSaveCardEdits}
                  className="print:hidden bg-white p-4 rounded-2xl border border-slate-200 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="font-bold text-[#0f1e36]">
                      Odeeffannoo Kaardii Eenyummaa Gulaali — {currentCard.fullName} ({currentCard.holderId})
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowEditPanel(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Maqaa Guutuu (Full Name)
                      </label>
                      <input
                        type="text"
                        value={editDraft.fullName || ''}
                        onChange={(e) => setEditDraft({ ...editDraft, fullName: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Gahee (Role Label)
                      </label>
                      <input
                        type="text"
                        value={editDraft.role || ''}
                        onChange={(e) => setEditDraft({ ...editDraft, role: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Kutaa / Waajjira (Grade / Dept)
                      </label>
                      <input
                        type="text"
                        value={editDraft.gradeOrDept || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, gradeOrDept: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Garee Dhiigaa (Blood Type)
                      </label>
                      <select
                        value={editDraft.bloodType || 'O+'}
                        onChange={(e) => setEditDraft({ ...editDraft, bloodType: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                      >
                        {['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'].map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Bilbila Hatattamaa (Emergency Phone)
                      </label>
                      <input
                        type="text"
                        value={editDraft.emergencyPhone || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, emergencyPhone: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Maatii / Ittigaafatamaa (Guardian)
                      </label>
                      <input
                        type="text"
                        value={editDraft.parentGuardianName || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, parentGuardianName: e.target.value })
                        }
                        placeholder="Optional"
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Fayda / Regional / TIN ID
                      </label>
                      <input
                        type="text"
                        value={editDraft.nationalOrRegionalId || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, nationalOrRegionalId: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Guyyaa Dhumaa (Expiry Date)
                      </label>
                      <input
                        type="text"
                        value={editDraft.expiryDate || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, expiryDate: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Haala Kaardii (Status)
                      </label>
                      <select
                        value={editDraft.status || 'valid'}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, status: e.target.value as any })
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                      >
                        <option value="valid">VALID (Active)</option>
                        <option value="expired">EXPIRED</option>
                        <option value="revoked">REVOKED</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowEditPanel(false)}
                      className="px-3.5 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-bold cursor-pointer"
                    >
                      Dhiisi
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-[#0f1e36] hover:bg-[#193055] text-white rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-amber-400" />
                      <span>Kuusi & QR Haaraa Qopheessi</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Card Meta & Print Guidance */}
              <div className="print:hidden flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
                <span className="font-mono text-[11px]">
                  Format: <strong>CR80 PVC Standard (85.6 × 53.98 mm)</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">
                  Barcode: <strong>{currentCard.barcodeNumber}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">
                  Holders Ready: <strong>{cards.length} Students & Staff</strong>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: GATE SECURITY SCANNER TERMINAL */}
        {activeTab === 'gate_scanner' && allowGateScanner && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 print:hidden">
            {/* Left: Scanner Terminal Controls */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-md">
                <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-5 h-5 text-amber-400" />
                    <h3 className="font-bold text-sm text-white">
                      Iskanera Kaameraa QR Balbalaa (Live Camera QR Scanner)
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {!cameraActive ? (
                      <button
                        type="button"
                        onClick={startLiveCamera}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Kaameraa Bani</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopLiveCamera}
                        className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <VideoOff className="w-3.5 h-3.5" />
                        <span>Kaameraa Cufi</span>
                      </button>
                    )}
                    <label className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>QR Photo</span>
                      <input type="file" accept="image/*" onChange={handleDecodeQrImageFile} className="hidden" />
                    </label>
                  </div>
                </div>

                {cameraError && (
                  <div className="mt-3 p-2.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px]">
                    {cameraError}
                  </div>
                )}

                {/* Live Camera Feed / Viewfinder */}
                <div className="my-4 relative bg-black rounded-xl h-56 border-2 border-dashed border-amber-500/50 flex flex-col items-center justify-center overflow-hidden">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  {!cameraActive && (
                    <>
                      <div className="w-32 h-32 border-2 border-amber-400 rounded-lg relative flex items-center justify-center">
                        <QrCode className="w-16 h-16 text-amber-400/40" />
                      </div>
                      <span className="text-[11px] text-amber-300 font-mono mt-3">
                        {isScanning
                          ? 'Qorachaa jira (Scanning & Verifying...)'
                          : 'Kaameraa Bani tuqaa QR kaardii dubbisuuf ykn ID galchaa'}
                      </span>
                    </>
                  )}
                  {cameraActive && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-40 h-40 border-2 border-amber-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Bakka Balbala Seensaa (Terminal Gate Location)
                    </label>
                    <select
                      value={selectedGate}
                      onChange={(e) => setSelectedGate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white"
                    >
                      <option value="Main Campus Gate A (Burayu)">Main Campus Gate A (Burayu)</option>
                      <option value="Staff & Faculty Access Gate">Staff & Faculty Access Gate</option>
                      <option value="Bus Stop 01 - Gefersa Boarding">Bus Stop 01 - Gefersa Boarding</option>
                      <option value="Bus Stop 02 - Burayu Keta">Bus Stop 02 - Burayu Keta</option>
                      <option value="School Library Check-in">School Library Check-in</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Lakk. ID ykn Barcode Galchaa (Manual Input)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={scanInput}
                        onChange={(e) => setScanInput(e.target.value)}
                        placeholder="Fkn: 151 ykn CHA-EMP-001"
                        className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => handleScanId(scanInput || '151')}
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black rounded-xl transition cursor-pointer"
                      >
                        Iskaan
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <span className="text-[10px] text-slate-400 block mb-1.5 font-bold uppercase tracking-wider">
                      Quick Presets (Students & Staff):
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {cards.slice(0, 12).map((c) => (
                        <button
                          key={`${c.id}-${c.holderId}`}
                          type="button"
                          onClick={() => handleScanId(c.holderId)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg text-[10px] font-mono border border-slate-700 transition cursor-pointer"
                        >
                          {c.fullName.split(' ')[0]} ({c.holderId})
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Live Gate Verification Result */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              {scannedResult ? (
                <div className="bg-white rounded-2xl border-2 border-emerald-500 p-6 shadow-xl space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-emerald-900">
                          SEENSA EEYYAMAMEERA (ACCESS GRANTED)
                        </h4>
                        <span className="text-xs text-slate-500 font-mono">
                          {scannedResult.timestamp} · {selectedGate}
                        </span>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-emerald-600 text-white font-black text-xs rounded-lg uppercase">
                      VALID
                    </span>
                  </div>

                  <div className="flex items-center gap-4 py-2">
                    <CardPortrait
                      photoUrl={scannedResult.card.photoUrl}
                      fullName={scannedResult.card.fullName}
                      className="w-20 h-24 rounded-xl"
                    />
                    <div className="space-y-1">
                      <h3 className="font-black text-lg text-slate-900 leading-tight">
                        {scannedResult.card.fullName}
                      </h3>
                      <div className="text-xs text-slate-600 space-y-0.5">
                        <div>
                          ID:{' '}
                          <strong className="font-mono text-slate-900">
                            {scannedResult.card.holderId}
                          </strong>
                        </div>
                        <div>
                          Gahee: <strong className="text-slate-900">{scannedResult.card.role}</strong>
                        </div>
                        <div>
                          Kutaa / Dept:{' '}
                          <strong className="text-slate-900">{scannedResult.card.gradeOrDept}</strong>
                        </div>
                        <div>
                          Bilbila:{' '}
                          <strong className="font-mono text-slate-900">
                            {scannedResult.card.emergencyPhone}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                    <div
                      className={`p-2.5 rounded-xl border ${
                        scannedResult.clearedPayment
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      <span className="text-[10px] font-bold block uppercase">
                        Haala Kaffaltii (Clearance)
                      </span>
                      <strong className="text-xs font-black">
                        {scannedResult.clearedPayment ? 'Kaffalamee Xumurame' : 'Kaffaltiin Eeggachaa Jira'}
                      </strong>
                    </div>

                    <div className="p-2.5 rounded-xl border bg-sky-50 border-sky-200 text-sky-800">
                      <span className="text-[10px] font-bold block uppercase">
                        Konkolaataa (Bus Service)
                      </span>
                      <strong className="text-xs font-black">
                        {scannedResult.card.busRouteTitle
                          ? scannedResult.card.busRouteTitle.split('(')[0]
                          : 'Campus Member'}
                      </strong>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 rounded-2xl border border-dashed border-slate-300 p-12 text-center flex flex-col items-center justify-center h-full">
                  <QrCode className="w-16 h-16 text-slate-300 mb-3" />
                  <h4 className="font-bold text-sm text-slate-700">Ragaan Iskaanii Asitti Mul'ata</h4>
                  <p className="text-xs text-slate-500 max-w-sm mt-1">
                    Bitaarraa kaardii kamiyyuu filachuun ykn lakk. ID galchuun "Iskaan" tuqaa.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: GATE SCAN LOGS HISTORY */}
        {activeTab === 'scan_logs' && allowGateScanner && (
          <div className="pt-5 space-y-4 print:hidden">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#0f1e36]">
                  Galmee Seensaa fi Bahiinsa Balbalaa (Gate Access Logbook)
                </h3>
                <p className="text-xs text-slate-500">
                  Barattootaa fi hojjettoota balbala qaxxaamuran
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold px-3 py-1 bg-slate-100 text-slate-800 rounded-lg">
                Total Logs: {gateLogs.length}
              </span>
            </div>

            <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200 shadow-xs max-h-[460px] overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-[10px] uppercase text-slate-400 border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Sa'aatii</th>
                    <th className="py-3 px-4">ID & Maqaa</th>
                    <th className="py-3 px-4">Gahee & Kutaa</th>
                    <th className="py-3 px-4">Balbala / Gate</th>
                    <th className="py-3 px-4">Kaffaltii</th>
                    <th className="py-3 px-4 text-right">Haala</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {gateLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-900 block">
                          {log.cardHolderId}
                        </span>
                        <strong className="text-slate-800">{log.cardHolderName}</strong>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <span>{log.role}</span>
                        <span className="text-[10px] text-slate-400 block">{log.gradeOrDept}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                        {log.gateLocation}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            log.paymentClearance === 'cleared'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {log.paymentClearance === 'cleared' ? 'Cleared' : 'Pending Fee'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg">
                          <Check className="w-3.5 h-3.5" />
                          <span>GRANTED</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
