import React, { useEffect, useMemo, useState } from 'react';
import {
  Barcode,
  Camera,
  Check,
  Download,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import QRCode from 'qrcode';
import { CHILIMO_INFO } from '../data/mockData';
import type { SmartDigitalIdCard } from '../types';

export type DigitalIdCardKind = 'student' | 'teacher' | 'staff';

export interface DigitalIDCardUser {
  id?: string;
  name: string;
  role: string;
  profilePicture?: string;
  photoUrl?: string;
  departmentOrGrade?: string;
  phone?: string;
  emergencyPhone?: string;
  bloodType?: string;
}

export interface DigitalIDCardProps {
  user?: DigitalIDCardUser;
  name?: string;
  role?: string;
  profilePicture?: string;
  idNumber?: string;
  departmentOrGrade?: string;
  academicYear?: string;
  bloodType?: string;
  emergencyPhone?: string;
  guardianOrCode?: string;
  busRoute?: string;
  barcodeNumber?: string;
  nationalId?: string;
  issueDate?: string;
  expiryDate?: string;
  status?: 'valid' | 'revoked' | 'expired';
  cardType?: DigitalIdCardKind;
  initialSide?: 'both' | 'front' | 'back';
  showSideToggle?: boolean;
  showDownloadControls?: boolean;
  onPhotoUpload?: (file: File) => void;
}

function inferCardType(role: string, explicit?: DigitalIdCardKind): DigitalIdCardKind {
  if (explicit) return explicit;
  const r = role.toLowerCase();
  if (r.includes('teacher') || r.includes('barsiis') || r.includes('faculty') || r.includes('instructor')) {
    return 'teacher';
  }
  if (r.includes('student') || r.includes('barat') || r.includes('grade') || r.includes('kg')) {
    return 'student';
  }
  return 'staff';
}

function getInitials(fullName: string): string {
  return (
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'CA'
  );
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

async function paintFrontToCanvas(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  h: number,
  data: {
    name: string;
    role: string;
    cardType: DigitalIdCardKind;
    idNumber: string;
    departmentOrGrade: string;
    academicYear: string;
    barcodeNumber: string;
    expiryDate: string;
    status: string;
    profilePicture?: string;
  }
) {
  ctx.save();
  drawRoundedRectPath(ctx, ox, oy, w, h, 36);
  ctx.clip();

  // Deep navy gradient
  const grad = ctx.createLinearGradient(ox, oy, ox + w, oy + h);
  grad.addColorStop(0, '#0f1e36');
  grad.addColorStop(0.55, '#14284b');
  grad.addColorStop(1, '#0a1526');
  ctx.fillStyle = grad;
  ctx.fillRect(ox, oy, w, h);

  // Subtle decorative crest watermark
  const crestImg = await loadCanvasImage(CHILIMO_INFO.logoUrl);
  if (crestImg) {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.drawImage(crestImg, ox + w - 340, oy + h - 340, 300, 300);
    ctx.restore();
  }

  // Header strip
  const pad = 42;
  if (crestImg) {
    ctx.drawImage(crestImg, ox + pad, oy + 32, 76, 76);
  }
  ctx.fillStyle = '#fcd34d';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText(CHILIMO_INFO.name, ox + pad + 92, oy + 66);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('BURAYU · OROMIA · ETHIOPIA', ox + pad + 92, oy + 94);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  const kindLabel =
    data.cardType === 'student'
      ? 'OFFICIAL STUDENT ID'
      : data.cardType === 'teacher'
      ? 'OFFICIAL TEACHER ID'
      : 'OFFICIAL STAFF ID';
  ctx.fillText(kindLabel, ox + w - pad, oy + 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(data.academicYear.split(' ')[0] || '2025/2026', ox + w - pad, oy + 92);
  ctx.textAlign = 'left';

  // Header gold hairline
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + pad, oy + 124);
  ctx.lineTo(ox + w - pad, oy + 124);
  ctx.stroke();

  // Portrait frame
  const photoX = ox + pad;
  const photoY = oy + 162;
  const photoW = 200;
  const photoH = 248;

  ctx.save();
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 24);
  ctx.clip();

  const portraitImg = data.profilePicture ? await loadCanvasImage(data.profilePicture) : null;
  if (portraitImg) {
    // Cover-crop portrait cleanly
    const imgRatio = portraitImg.width / portraitImg.height;
    const boxRatio = photoW / photoH;
    let drawW = photoW;
    let drawH = photoH;
    let dx = photoX;
    let dy = photoY;
    if (imgRatio > boxRatio) {
      drawW = photoH * imgRatio;
      dx = photoX - (drawW - photoW) / 2;
    } else {
      drawH = photoW / imgRatio;
      dy = photoY - (drawH - photoH) / 2;
    }
    ctx.drawImage(portraitImg, dx, dy, drawW, drawH);
  } else {
    ctx.fillStyle = '#183059';
    ctx.fillRect(photoX, photoY, photoW, photoH);
    ctx.fillStyle = '#fcd34d';
    ctx.font = '700 62px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(getInitials(data.name), photoX + photoW / 2, photoY + photoH / 2 + 12);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('PROFILE PHOTO', photoX + photoW / 2, photoY + photoH / 2 + 52);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // Portrait gold border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 4;
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 24);
  ctx.stroke();

  // Details column
  const infoX = photoX + photoW + 36;
  const maxInfoW = ox + w - pad - infoX;

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('FULL NAME / MAQAA GUUTUU', infoX, oy + 186);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(fitText(ctx, data.name, maxInfoW), infoX, oy + 230);

  // Grid row: ID Number + Role
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('ID NUMBER', infoX, oy + 280);
  ctx.fillText('ROLE / GAHEE', infoX + maxInfoW * 0.44, oy + 280);

  ctx.fillStyle = '#fcd34d';
  ctx.font = '700 24px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(fitText(ctx, data.idNumber, maxInfoW * 0.4), infoX, oy + 312);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(fitText(ctx, data.role.split('(')[0].trim(), maxInfoW * 0.54), infoX + maxInfoW * 0.44, oy + 312);

  // Department or Grade
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(
    data.cardType === 'student' ? 'GRADE / KUTAA' : 'DEPARTMENT / WAAJJIRA',
    infoX,
    oy + 362
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(fitText(ctx, data.departmentOrGrade, maxInfoW), infoX, oy + 394);

  // Bottom bar hairline
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + pad, oy + h - 102);
  ctx.lineTo(ox + w - pad, oy + h - 102);
  ctx.stroke();

  // Barcode pill box
  ctx.fillStyle = '#ffffff';
  drawRoundedRectPath(ctx, ox + pad, oy + h - 82, 360, 48, 10);
  ctx.fill();

  // Draw crisp vertical barcode lines
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 18; i++) {
    const bw = i % 3 === 0 ? 4 : 2;
    ctx.fillRect(ox + pad + 16 + i * 5, oy + h - 72, bw, 28);
  }
  ctx.font = '800 21px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(fitText(ctx, data.barcodeNumber, 235), ox + pad + 116, oy + h - 51);

  // Expiry & status
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 19px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`VALID UNTIL: ${data.expiryDate}`, ox + w - pad, oy + h - 62);
  ctx.fillStyle =
    data.status === 'valid' ? '#34d399' : data.status === 'revoked' ? '#fb7185' : '#fbbf24';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`STATUS: ${data.status.toUpperCase()}`, ox + w - pad, oy + h - 36);
  ctx.textAlign = 'left';

  ctx.restore();

  // Outer gold border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 5;
  drawRoundedRectPath(ctx, ox + 2.5, oy + 2.5, w - 5, h - 5, 36);
  ctx.stroke();
}

async function paintBackToCanvas(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  h: number,
  data: {
    name: string;
    idNumber: string;
    bloodType: string;
    emergencyPhone: string;
    guardianOrCode?: string;
    busRoute?: string;
    nationalId?: string;
    issueDate: string;
    status: string;
    qrDataUrl: string;
  }
) {
  ctx.save();
  drawRoundedRectPath(ctx, ox, oy, w, h, 36);
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox, oy, w, h);

  const pad = 44;

  // Top header
  ctx.fillStyle = '#0f1e36';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('CHILIMO ACADEMY SECURITY VALIDATION', ox + pad, oy + 66);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 20px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(data.nationalId || `ID-${data.idNumber}`, ox + w - pad, oy + 66);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + pad, oy + 92);
  ctx.lineTo(ox + w - pad, oy + 92);
  ctx.stroke();

  // QR box on left
  const qrSize = 240;
  const qrX = ox + pad;
  const qrY = oy + 148;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 18);
  ctx.stroke();

  const qrImg = data.qrDataUrl ? await loadCanvasImage(data.qrDataUrl) : null;
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }
  ctx.fillStyle = '#64748b';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN FOR GATE VERIFICATION', qrX + qrSize / 2, qrY + qrSize + 38);
  ctx.textAlign = 'left';

  // Details table on right
  const rightX = qrX + qrSize + 44;
  const rightW = ox + w - pad - rightX;
  const rows: { label: string; value: string; color?: string }[] = [
    { label: 'Holder Name:', value: data.name },
    { label: 'Blood Group:', value: data.bloodType || 'O+', color: '#be123c' },
    { label: 'Emergency Phone:', value: data.emergencyPhone },
    ...(data.guardianOrCode ? [{ label: 'Guardian / Code:', value: data.guardianOrCode }] : []),
    ...(data.busRoute ? [{ label: 'Bus Route:', value: data.busRoute.split('(')[0].trim(), color: '#92400e' }] : [])
  ];

  let rowY = oy + 160;
  for (const row of rows) {
    ctx.fillStyle = '#64748b';
    ctx.font = '500 21px system-ui, sans-serif';
    ctx.fillText(row.label, rightX, rowY);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.color || '#0f172a';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(fitText(ctx, row.value, rightW * 0.58), ox + w - pad, rowY);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rightX, rowY + 14);
    ctx.lineTo(ox + w - pad, rowY + 14);
    ctx.stroke();

    rowY += 54;
  }

  // Disclaimer notice
  ctx.fillStyle = '#64748b';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText(
    `Kaardiin kun kan Chilimo Academy Burayuu ti. Yoo argitan: ${CHILIMO_INFO.phone}`,
    rightX,
    oy + h - 122
  );

  // Bottom bar
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox + pad, oy + h - 92);
  ctx.lineTo(ox + w - pad, oy + h - 92);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText(`Issued: ${data.issueDate}  ·  Authorized: Director Geda Dadi`, ox + pad, oy + h - 42);

  // Status badge
  const isValid = data.status === 'valid';
  ctx.fillStyle = isValid ? '#d1fae5' : '#ffe4e6';
  drawRoundedRectPath(ctx, ox + w - pad - 210, oy + h - 72, 210, 42, 10);
  ctx.fill();
  ctx.fillStyle = isValid ? '#065f46' : '#9f1239';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isValid ? 'VERIFIED & ACTIVE' : data.status.toUpperCase(), ox + w - pad - 105, oy + h - 44);
  ctx.textAlign = 'left';

  ctx.restore();

  // Outer navy border
  ctx.strokeStyle = '#0f1e36';
  ctx.lineWidth = 5;
  drawRoundedRectPath(ctx, ox + 2.5, oy + 2.5, w - 5, h - 5, 36);
  ctx.stroke();
}

export async function downloadBatchIdCardsA4Png(params: {
  cards: SmartDigitalIdCard[];
  sideMode?: 'front' | 'back' | 'both_pairs';
  sheetTitle?: string;
}): Promise<{ sheetsExported: number; cardsCount: number }> {
  const { cards, sideMode = 'front', sheetTitle = 'CHILIMO ACADEMY · OFFICIAL BATCH ID SHEET' } = params;
  if (!cards.length) return { sheetsExported: 0, cardsCount: 0 };

  const perPage = sideMode === 'both_pairs' ? 4 : 8;
  const sheetW = 1800;
  const sheetH = 2545;
  const cardW = 780;
  const cardH = 492;
  const marginX = 96;
  const colGap = 48;
  const topHeader = 165;
  const rowGap = 48;

  let sheetsExported = 0;

  for (let start = 0; start < cards.length; start += perPage) {
    const chunk = cards.slice(start, start + perPage);
    const pageNum = Math.floor(start / perPage) + 1;
    const totalPages = Math.ceil(cards.length / perPage);

    const canvas = document.createElement('canvas');
    canvas.width = sheetW;
    canvas.height = sheetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sheetW, sheetH);

    // Header banner
    ctx.fillStyle = '#0f1e36';
    ctx.fillRect(0, 0, sheetW, 120);
    ctx.fillStyle = '#fcd34d';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText(sheetTitle, marginX, 58);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(
      `Burayu, Oromia · Page ${pageNum} of ${totalPages} · ${chunk.length} ID Card(s) · Cut along dashed lines`,
      marginX,
      94
    );

    for (let idx = 0; idx < chunk.length; idx++) {
      const card = chunk[idx];
      const qrDataUrl =
        sideMode !== 'front'
          ? await QRCode.toDataURL(card.qrPayload || card.holderId, {
              width: 280,
              margin: 1,
              color: { dark: '#0f1e36', light: '#ffffff' }
            }).catch(() => '')
          : '';

      if (sideMode === 'both_pairs') {
        const y = topHeader + idx * (cardH + rowGap);
        const frontX = marginX;
        const backX = marginX + cardW + colGap;

        await paintFrontToCanvas(ctx, frontX, y, cardW, cardH, {
          name: card.fullName,
          role: card.role,
          cardType: card.cardType,
          idNumber: card.holderId,
          departmentOrGrade: card.gradeOrDept,
          academicYear: card.academicYear,
          barcodeNumber: card.barcodeNumber,
          expiryDate: card.expiryDate,
          status: card.status,
          profilePicture: card.photoUrl
        });

        await paintBackToCanvas(ctx, backX, y, cardW, cardH, {
          name: card.fullName,
          idNumber: card.holderId,
          bloodType: card.bloodType,
          emergencyPhone: card.emergencyPhone,
          guardianOrCode: card.parentGuardianName || card.employeeCode,
          busRoute: card.busRouteTitle,
          nationalId: card.nationalOrRegionalId,
          issueDate: card.issueDate,
          status: card.status,
          qrDataUrl
        });

        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.strokeRect(frontX - 10, y - 10, cardW + 20, cardH + 20);
        ctx.strokeRect(backX - 10, y - 10, cardW + 20, cardH + 20);
        ctx.restore();
      } else {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = marginX + col * (cardW + colGap);
        const y = topHeader + row * (cardH + rowGap);

        if (sideMode === 'front') {
          await paintFrontToCanvas(ctx, x, y, cardW, cardH, {
            name: card.fullName,
            role: card.role,
            cardType: card.cardType,
            idNumber: card.holderId,
            departmentOrGrade: card.gradeOrDept,
            academicYear: card.academicYear,
            barcodeNumber: card.barcodeNumber,
            expiryDate: card.expiryDate,
            status: card.status,
            profilePicture: card.photoUrl
          });
        } else {
          await paintBackToCanvas(ctx, x, y, cardW, cardH, {
            name: card.fullName,
            idNumber: card.holderId,
            bloodType: card.bloodType,
            emergencyPhone: card.emergencyPhone,
            guardianOrCode: card.parentGuardianName || card.employeeCode,
            busRoute: card.busRouteTitle,
            nationalId: card.nationalOrRegionalId,
            issueDate: card.issueDate,
            status: card.status,
            qrDataUrl
          });
        }

        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 10, y - 10, cardW + 20, cardH + 20);
        ctx.restore();
      }
    }

    const pngUrl = canvas.toDataURL('image/png', 1.0);
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `Chilimo-A4-ID-Sheet-${sideMode}-P${pageNum}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    sheetsExported++;
  }

  return { sheetsExported, cardsCount: cards.length };
}

export const DigitalIDCard: React.FC<DigitalIDCardProps> = ({
  user,
  name,
  role,
  profilePicture,
  idNumber,
  departmentOrGrade,
  academicYear = '2025/2026 (2018 A.L.I)',
  bloodType,
  emergencyPhone,
  guardianOrCode,
  busRoute,
  barcodeNumber,
  nationalId,
  issueDate = '2025-09-10',
  expiryDate,
  status = 'valid',
  cardType,
  initialSide = 'both',
  showSideToggle = true,
  showDownloadControls = true,
  onPhotoUpload
}) => {
  const resolvedName = name || user?.name || 'Chilimo Member';
  const resolvedRole = role || user?.role || 'Student';
  const resolvedPhoto = profilePicture || user?.profilePicture || user?.photoUrl;
  const resolvedIdNumber = idNumber || user?.id || 'CHA-2026-001';
  const resolvedDepartment =
    departmentOrGrade || user?.departmentOrGrade || 'Chilimo Academy · Burayu';
  const resolvedPhone =
    emergencyPhone || user?.emergencyPhone || user?.phone || CHILIMO_INFO.phone;
  const resolvedBlood = bloodType || user?.bloodType || 'O+';

  const resolvedCardType = inferCardType(resolvedRole, cardType);
  const resolvedExpiry =
    expiryDate || (resolvedCardType === 'student' ? '2026-07-30' : '2028-08-31');
  const resolvedBarcode =
    barcodeNumber ||
    `CHA-2026-${resolvedCardType === 'student' ? 'STU' : resolvedCardType === 'teacher' ? 'TCH' : 'STF'}-${resolvedIdNumber}`;

  const [cardSide, setCardSide] = useState<'both' | 'front' | 'back'>(initialSide);
  const [imgFailed, setImgFailed] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloadingMode, setDownloadingMode] = useState<'front' | 'back' | 'both' | null>(null);
  const [downloadedFeedback, setDownloadedFeedback] = useState<string>('');

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedPhoto]);

  const qrPayload = useMemo(
    () =>
      JSON.stringify({
        id: resolvedIdNumber,
        name: resolvedName,
        role: resolvedCardType,
        deptOrGrade: resolvedDepartment,
        school: CHILIMO_INFO.name,
        campus: 'Burayu Oromia',
        bus: busRoute || 'N/A',
        emergency: resolvedPhone,
        blood: resolvedBlood,
        nationalId: nationalId || `ORO-BUR-${resolvedIdNumber}`,
        status: status === 'valid' ? 'VALID_ACTIVE' : status.toUpperCase()
      }),
    [
      resolvedIdNumber,
      resolvedName,
      resolvedCardType,
      resolvedDepartment,
      busRoute,
      resolvedPhone,
      resolvedBlood,
      nationalId,
      status
    ]
  );

  useEffect(() => {
    QRCode.toDataURL(qrPayload, {
      width: 300,
      margin: 1,
      color: { dark: '#0f1e36', light: '#ffffff' }
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [qrPayload]);

  const handleDownloadPng = async (mode: 'front' | 'back' | 'both') => {
    setDownloadingMode(mode);
    setDownloadedFeedback('');
    try {
      const cardW = 1012;
      const cardH = 638;
      const gap = 48;
      const canvas = document.createElement('canvas');

      if (mode === 'both') {
        canvas.width = cardW * 2 + gap;
        canvas.height = cardH;
      } else {
        canvas.width = cardW;
        canvas.height = cardH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (mode === 'front' || mode === 'both') {
        await paintFrontToCanvas(ctx, 0, 0, cardW, cardH, {
          name: resolvedName,
          role: resolvedRole,
          cardType: resolvedCardType,
          idNumber: resolvedIdNumber,
          departmentOrGrade: resolvedDepartment,
          academicYear,
          barcodeNumber: resolvedBarcode,
          expiryDate: resolvedExpiry,
          status,
          profilePicture: resolvedPhoto
        });
      }

      if (mode === 'back' || mode === 'both') {
        const ox = mode === 'both' ? cardW + gap : 0;
        await paintBackToCanvas(ctx, ox, 0, cardW, cardH, {
          name: resolvedName,
          idNumber: resolvedIdNumber,
          bloodType: resolvedBlood,
          emergencyPhone: resolvedPhone,
          guardianOrCode,
          busRoute,
          nationalId,
          issueDate,
          status,
          qrDataUrl
        });
      }

      const pngUrl = canvas.toDataURL('image/png', 1.0);
      const safeName = (resolvedName || 'member')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `Chilimo-ID-${safeName || resolvedIdNumber}-${mode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloadedFeedback(
        mode === 'both'
          ? 'Front & Back PNG downloaded'
          : mode === 'front'
          ? 'Front ID PNG downloaded'
          : 'Back ID PNG downloaded'
      );
      setTimeout(() => setDownloadedFeedback(''), 3500);
    } finally {
      setDownloadingMode(null);
    }
  };

  const initials = getInitials(resolvedName);

  return (
    <div className="space-y-4">
      {(showSideToggle || showDownloadControls) && (
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200">
          {showSideToggle && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setCardSide('both')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  cardSide === 'both'
                    ? 'bg-[#0f1e36] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Front &amp; Back
              </button>
              <button
                type="button"
                onClick={() => setCardSide('front')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  cardSide === 'front'
                    ? 'bg-[#0f1e36] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => setCardSide('back')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  cardSide === 'back'
                    ? 'bg-[#0f1e36] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Back &amp; QR
              </button>
            </div>
          )}

          {showDownloadControls && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={downloadingMode !== null}
                onClick={() => handleDownloadPng('front')}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition disabled:opacity-60"
              >
                {downloadingMode === 'front' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Front PNG</span>
              </button>

              <button
                type="button"
                disabled={downloadingMode !== null}
                onClick={() => handleDownloadPng('back')}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition disabled:opacity-60"
              >
                {downloadingMode === 'back' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Back PNG</span>
              </button>

              <button
                type="button"
                disabled={downloadingMode !== null}
                onClick={() => handleDownloadPng(cardSide)}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition disabled:opacity-60"
              >
                {downloadingMode === cardSide ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Download as PNG</span>
              </button>
            </div>
          )}
        </div>
      )}

      {downloadedFeedback && (
        <div className="print:hidden px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{downloadedFeedback}</span>
        </div>
      )}

      {/* CR80 Physical ID Card Preview */}
      <div
        className={`grid gap-6 justify-items-center items-center ${
          cardSide === 'both'
            ? 'grid-cols-1 xl:grid-cols-2 print:grid-cols-2'
            : 'grid-cols-1'
        }`}
      >
        {(cardSide === 'both' || cardSide === 'front') && (
          <div className="w-full flex flex-col items-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Front Side · Fuuldura Kaardii
            </span>
            <div className="w-full max-w-[400px] aspect-[1.586/1] rounded-2xl shadow-xl print:shadow-none overflow-hidden relative border-2 border-amber-400 bg-gradient-to-br from-[#0f1e36] via-[#14284b] to-[#0a1526] text-white p-4 flex flex-col justify-between">
              <img
                src={CHILIMO_INFO.logoUrl}
                alt="Chilimo Watermark"
                className="absolute right-3 bottom-3 w-36 h-36 opacity-10 pointer-events-none object-contain"
              />

              {/* Header */}
              <div className="flex items-center justify-between pb-2 border-b border-amber-500/40 relative z-10">
                <div className="flex items-center gap-2.5">
                  <img
                    src={CHILIMO_INFO.logoUrl}
                    alt="Chilimo Academy Crest"
                    className="w-8 h-8 object-contain"
                  />
                  <div>
                    <h3 className="font-serif font-black text-xs sm:text-sm tracking-wide text-amber-300 uppercase leading-none">
                      {CHILIMO_INFO.name}
                    </h3>
                    <span className="text-[8px] sm:text-[9px] text-slate-300 font-sans tracking-widest block uppercase mt-0.5">
                      Burayu · Oromia · Ethiopia
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[8px] text-amber-400 font-bold block uppercase tracking-wider">
                    {resolvedCardType === 'student'
                      ? 'Student ID'
                      : resolvedCardType === 'teacher'
                      ? 'Teacher ID'
                      : 'Staff ID'}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums font-bold text-white">
                    {academicYear.split(' ')[0]}
                  </span>
                </div>
              </div>

              {/* Profile Picture & Primary Identity */}
              <div className="flex items-center gap-3.5 py-1.5 relative z-10">
                <div className="relative shrink-0">
                  {resolvedPhoto && !imgFailed ? (
                    <img
                      src={resolvedPhoto}
                      alt={resolvedName}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-20 h-24 rounded-xl object-cover border-2 border-amber-400 shadow-md bg-slate-800"
                    />
                  ) : (
                    <div className="w-20 h-24 rounded-xl bg-[#183059] border-2 border-amber-400 flex flex-col items-center justify-center text-amber-300 font-serif font-bold select-none">
                      <span className="text-lg tracking-wide">{initials}</span>
                      <span className="text-[8px] font-sans text-slate-300 mt-0.5 uppercase tracking-wider">
                        No Photo
                      </span>
                    </div>
                  )}

                  {onPhotoUpload && (
                    <label
                      title="Upload profile picture"
                      className="print:hidden absolute -bottom-1.5 -right-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-full p-1.5 border-2 border-[#0f1e36] cursor-pointer shadow-md transition"
                    >
                      <Camera className="w-3 h-3" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) onPhotoUpload(file);
                        }}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <div className="space-y-1 text-xs min-w-0 flex-1">
                  <div>
                    <span className="text-[8px] uppercase tracking-wider text-amber-400 font-semibold block">
                      Full Name / Maqaa Guutuu
                    </span>
                    <h4 className="font-black text-sm text-white leading-tight truncate">{resolvedName}</h4>
                  </div>

                  <div className="grid grid-cols-2 gap-x-2 text-[10px]">
                    <div>
                      <span className="text-slate-400 text-[8px] block">ID Number:</span>
                      <strong className="font-mono tabular-nums text-amber-300 font-bold">
                        {resolvedIdNumber}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[8px] block">Role / Gahee:</span>
                      <strong className="text-white font-bold truncate block">
                        {resolvedRole.split('(')[0].trim()}
                      </strong>
                    </div>
                    <div className="col-span-2 mt-0.5">
                      <span className="text-slate-400 text-[8px] block">
                        {resolvedCardType === 'student' ? 'Grade / Kutaa:' : 'Department / Waajjira:'}
                      </span>
                      <strong className="text-white font-bold truncate block">
                        {resolvedDepartment}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Barcode & Expiry */}
              <div className="pt-1.5 border-t border-amber-500/30 flex items-center justify-between text-[9px] relative z-10">
                <div className="bg-white px-1.5 py-0.5 rounded font-mono tabular-nums text-[9px] tracking-wider text-slate-900 font-black flex items-center gap-1">
                  <Barcode className="w-4 h-3.5 shrink-0" />
                  <span>{resolvedBarcode}</span>
                </div>

                <div className="text-right text-[8px] text-slate-300 font-mono tabular-nums">
                  <div>
                    Valid Until: <span className="text-amber-300 font-bold">{resolvedExpiry}</span>
                  </div>
                  <div
                    className={`font-bold ${
                      status === 'valid'
                        ? 'text-emerald-400'
                        : status === 'revoked'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                    }`}
                  >
                    STATUS: {status.toUpperCase()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {(cardSide === 'both' || cardSide === 'back') && (
          <div className="w-full flex flex-col items-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Back Side &amp; QR · Duuba Kaardii
            </span>
            <div className="w-full max-w-[400px] aspect-[1.586/1] rounded-2xl shadow-xl print:shadow-none overflow-hidden relative border-2 border-[#0f1e36] bg-white text-slate-900 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                <div className="flex items-center gap-1.5 text-[11px] font-black text-[#0f1e36]">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>CHILIMO ACADEMY SECURITY</span>
                </div>
                <span className="text-[9px] font-mono tabular-nums text-slate-500">
                  {nationalId || `ID-${resolvedIdNumber}`}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-3 items-center py-1">
                <div className="col-span-4 flex flex-col items-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR code for ${resolvedName}`}
                      className="w-24 h-24 border border-slate-200 rounded-lg p-0.5 bg-white"
                    />
                  ) : (
                    <div className="w-24 h-24 bg-slate-100 flex items-center justify-center rounded-lg text-slate-400 text-[10px]">
                      QR...
                    </div>
                  )}
                  <span className="text-[8px] font-mono text-slate-500 mt-0.5">Scan for Gate SIS</span>
                </div>

                <div className="col-span-8 space-y-1 text-[10px]">
                  <div className="flex justify-between border-b border-slate-100 pb-0.5">
                    <span className="text-slate-500">Dhiiga / Blood:</span>
                    <strong className="text-rose-700 font-black">{resolvedBlood}</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-0.5">
                    <span className="text-slate-500">Bilbila Hatattamaa:</span>
                    <strong className="text-slate-900 font-mono tabular-nums font-bold">
                      {resolvedPhone}
                    </strong>
                  </div>
                  {guardianOrCode && (
                    <div className="flex justify-between border-b border-slate-100 pb-0.5 gap-2">
                      <span className="text-slate-500 shrink-0">
                        {resolvedCardType === 'student' ? 'Maatii / Guardian:' : 'Code / ID:'}
                      </span>
                      <strong className="text-slate-900 font-bold truncate">{guardianOrCode}</strong>
                    </div>
                  )}
                  {busRoute && (
                    <div className="flex justify-between border-b border-slate-100 pb-0.5 gap-2">
                      <span className="text-slate-500 shrink-0">Baasii / Bus:</span>
                      <strong className="text-amber-800 font-bold truncate">
                        {busRoute.split('(')[0]}
                      </strong>
                    </div>
                  )}
                  <div className="text-[8px] text-slate-500 leading-tight pt-0.5">
                    Kaardiin kun kan Chilimo Academy Burayuu ti. Yoo argitan bilbila {CHILIMO_INFO.phone} irratti bilbilaa.
                  </div>
                </div>
              </div>

              <div className="pt-1.5 border-t border-slate-200 flex justify-between items-center text-[9px]">
                <div className="flex items-center gap-1 text-slate-500">
                  <span>
                    Issued: <span className="font-mono tabular-nums">{issueDate}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <strong className="text-slate-800 font-serif">Director Geda Dadi</strong>
                </div>
                <span
                  className={`px-2 py-0.5 font-bold rounded text-[8px] ${
                    status === 'valid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {status === 'valid' ? 'VERIFIED & ACTIVE' : status.toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
