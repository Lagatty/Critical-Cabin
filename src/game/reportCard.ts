import { MODE_COPY } from './i18n';
import { EMPLOYEE_TITLES, STICKER_CATALOG } from './progression';
import type { EmployeeRank, GameSnapshot, PlayerProfile } from './types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(' ');
  let line = '';
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export function buildChallengeShareText(snap: GameSnapshot, profile: PlayerProfile): string {
  const isEn = snap.language === 'en';
  const rank = snap.rank;
  const locale = isEn ? 'en-US' : 'es-ES';

  if (isEn) {
    const modeTag =
      snap.gameMode === 'daily'
        ? `Daily Run ${snap.dailyCode}`
        : snap.gameMode === 'nightmare'
          ? `Nightmare Mode (${snap.durationSec}s)`
          : `${snap.durationSec}s Shift`;
    const gradePart = rank ? `Rank ${rank.grade} (${rank.title})` : 'Shift Finished';
    const streakPart = profile.dailyStreak > 1 ? ` · ${profile.dailyStreak}-day streak` : '';
    return `CABINA CRÍTICA · ${modeTag} — ${snap.score.toLocaleString(locale)} pts · ${gradePart} · ${snap.repairs} repairs · Combo x${snap.maxCombo || 1}${streakPart}. Can you beat my shift?`;
  }

  const modeTag =
    snap.gameMode === 'daily'
      ? `Reto Diario ${snap.dailyCode}`
      : snap.gameMode === 'nightmare'
        ? `Modo Pesadilla (${snap.durationSec}s)`
        : `Turno ${snap.durationSec}s`;
  const gradePart = rank ? `Rango ${rank.grade} (${rank.title})` : 'Turno terminado';
  const streakPart = profile.dailyStreak > 1 ? ` · Racha ${profile.dailyStreak} días` : '';
  return `CABINA CRÍTICA · ${modeTag} — ${snap.score.toLocaleString(locale)} pts · ${gradePart} · ${snap.repairs} reparaciones · Combo x${snap.maxCombo || 1}${streakPart}. ¿Puedes superar mi turno?`;
}

export function downloadEmployeeReportCard(snap: GameSnapshot, profile: PlayerProfile): void {
  const isEn = snap.language === 'en';
  const locale = isEn ? 'en-US' : 'es-ES';
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rank: EmployeeRank = snap.rank ?? {
    grade: 'B',
    title: isEn ? 'Orbital Technician' : 'Técnico Orbital',
    verdict: isEn
      ? 'The cabin is still in orbit. Somehow.'
      : 'La cabina sigue en órbita. Nadie sabe bien cómo.',
    accentColor: '#38BDF8',
  };
  const titleObj = EMPLOYEE_TITLES.find((t) => t.id === profile.selectedTitleId);
  const chosenTitle = titleObj
    ? isEn
      ? titleObj.labelEn
      : titleObj.label
    : isEn
      ? 'Orbital Intern'
      : 'Pasante Orbital';

  // Background deep retro orbital navy
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#102338');
  bgGrad.addColorStop(0.55, '#162534');
  bgGrad.addColorStop(1, '#0D1722');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle industrial blueprint grid
  ctx.strokeStyle = 'rgba(231, 229, 223, 0.05)';
  ctx.lineWidth = 2;
  for (let gx = 48; gx < W; gx += 72) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 48; gy < H; gy += 72) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Top NASA-punk hazard stripe bar
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, 32);
  ctx.clip();
  ctx.fillStyle = '#EAB308';
  ctx.fillRect(0, 0, W, 32);
  ctx.fillStyle = '#141C24';
  for (let sx = -40; sx < W + 40; sx += 56) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + 28, 0);
    ctx.lineTo(sx + 8, 32);
    ctx.lineTo(sx - 20, 32);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Outer card frame
  drawRoundedRect(ctx, 52, 72, W - 104, H - 144, 28);
  ctx.fillStyle = '#1A2430';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(231, 229, 223, 0.16)';
  ctx.stroke();

  // Header brand + mode badge
  ctx.fillStyle = '#F26419';
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(isEn ? 'ORBITAL EMPLOYEE REPORT' : 'REPORTE DE EMPLEADO ORBITAL', 100, 142);

  ctx.fillStyle = '#F4F2EC';
  ctx.font = '700 66px "Chakra Petch", sans-serif';
  ctx.fillText('CABINA CRÍTICA', 98, 212);

  const modeBadge = MODE_COPY[snap.language][snap.gameMode].badge;
  const modeStr =
    snap.gameMode === 'daily'
      ? `${modeBadge} · ${snap.dailyCode}`
      : `${modeBadge} · ${snap.durationSec}S`;
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  const modeW = ctx.measureText(modeStr).width + 36;
  drawRoundedRect(ctx, W - 100 - modeW, 118, modeW, 44, 10);
  ctx.fillStyle =
    snap.gameMode === 'nightmare' ? '#D63638' : snap.gameMode === 'daily' ? '#2B6CB0' : '#2D3A47';
  ctx.fill();
  ctx.fillStyle = '#F4F2EC';
  ctx.textAlign = 'center';
  ctx.fillText(modeStr, W - 100 - modeW / 2, 148);

  // Divider
  ctx.strokeStyle = 'rgba(231, 229, 223, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(98, 248);
  ctx.lineTo(W - 98, 248);
  ctx.stroke();

  // Rank stamp block
  drawRoundedRect(ctx, 98, 286, 250, 250, 24);
  ctx.fillStyle = '#121B24';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = rank.accentColor;
  ctx.stroke();

  ctx.fillStyle = '#9AA7B4';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(isEn ? 'RATING' : 'EVALUACIÓN', 223, 330);

  ctx.fillStyle = rank.accentColor;
  ctx.font = '700 132px "Chakra Petch", sans-serif';
  ctx.fillText(rank.grade, 223, 466);

  ctx.fillStyle = '#E7E5DF';
  ctx.font = '700 18px "IBM Plex Mono", monospace';
  ctx.fillText(
    snap.outcome === 'victory'
      ? isEn
        ? 'SHIFT COMPLETE'
        : 'TURNO COMPLETADO'
      : isEn
        ? 'HULL LOST'
        : 'CASCO PERDIDO',
    223,
    514,
  );

  // Score & Titles
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9AA7B4';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(isEn ? 'FINAL SCORE' : 'PUNTAJE FINAL', 392, 326);

  ctx.fillStyle = '#F4F2EC';
  ctx.font = '700 88px "IBM Plex Mono", monospace';
  ctx.fillText(`${snap.score.toLocaleString(locale)}`, 390, 412);

  ctx.fillStyle = rank.accentColor;
  ctx.font = '700 34px "Chakra Petch", sans-serif';
  ctx.fillText(rank.title, 392, 468);

  ctx.fillStyle = '#C9CED3';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${isEn ? 'Role' : 'Cargo'}: ${chosenTitle}`, 392, 512);

  // Robot sarcastic verdict box
  drawRoundedRect(ctx, 98, 578, W - 196, 178, 18);
  ctx.fillStyle = '#121B24';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(242, 100, 25, 0.45)';
  ctx.stroke();

  ctx.fillStyle = '#F26419';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.fillText(isEn ? 'BOYA-BOT // OFFICIAL VERDICT:' : 'BOYA-BOT // DICTAMEN OFICIAL:', 132, 622);

  ctx.fillStyle = '#F4F2EC';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  wrapText(ctx, `“${rank.verdict}”`, 132, 672, W - 264, 40);

  // 4-metric telemetry grid
  const stats = [
    { label: isEn ? 'REPAIRS' : 'REPARACIONES', value: `${snap.repairs}`, color: '#F4F2EC' },
    { label: isEn ? 'MAX COMBO' : 'COMBO MÁX.', value: `x${snap.maxCombo || 1}`, color: '#EAB308' },
    {
      label: isEn ? 'FINAL HULL' : 'CASCO FINAL',
      value: `${Math.round(snap.integrity)}%`,
      color: snap.integrity > 50 ? '#16A34A' : '#F26419',
    },
    { label: isEn ? 'COFFEE HITS' : 'CAFÉ EN VISOR', value: `${snap.coffeeSplashesThisRun}`, color: '#D97706' },
  ];
  const cardW = (W - 196 - 48) / 4;
  stats.forEach((st, idx) => {
    const sx = 98 + idx * (cardW + 16);
    drawRoundedRect(ctx, sx, 796, cardW, 152, 16);
    ctx.fillStyle = '#121B24';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(231, 229, 223, 0.12)';
    ctx.stroke();

    ctx.fillStyle = '#9AA7B4';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(st.label, sx + cardW / 2, 842);

    ctx.fillStyle = st.color;
    ctx.font = '700 54px "IBM Plex Mono", monospace';
    ctx.fillText(st.value, sx + cardW / 2, 914);
  });

  // Equipped stickers strip
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9AA7B4';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText(isEn ? 'EQUIPPED COCKPIT STICKERS' : 'INSIGNIAS DE CABINA EQUIPADAS', 98, 1004);

  const equipped = STICKER_CATALOG.filter((s) => profile.equippedStickers.includes(s.id)).slice(0, 4);
  if (equipped.length === 0) {
    ctx.fillStyle = '#6B7B8C';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(isEn ? 'No stickers equipped yet' : 'Sin stickers equipados todavía', 98, 1054);
  } else {
    equipped.forEach((st, idx) => {
      const bx = 98 + idx * 224;
      drawRoundedRect(ctx, bx, 1026, 208, 86, 12);
      ctx.fillStyle = st.bgHex;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = st.accentHex;
      ctx.stroke();

      ctx.fillStyle = st.accentHex;
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.shortText, bx + 104, 1066);

      ctx.fillStyle = '#E7E5DF';
      ctx.font = '500 15px "IBM Plex Mono", monospace';
      const label = isEn ? st.nameEn : st.name;
      ctx.fillText(label.slice(0, 18), bx + 104, 1094);
    });
  }

  // Footer
  ctx.strokeStyle = 'rgba(231, 229, 223, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(98, 1160);
  ctx.lineTo(W - 98, 1160);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#E7E5DF';
  ctx.font = '700 24px "Chakra Petch", sans-serif';
  ctx.fillText(
    profile.dailyStreak > 0
      ? isEn
        ? `DAILY STREAK: ${profile.dailyStreak} DAY${profile.dailyStreak > 1 ? 'S' : ''}`
        : `RACHA DIARIA: ${profile.dailyStreak} DÍA${profile.dailyStreak > 1 ? 'S' : ''}`
      : isEn
        ? 'ORBITAL REPAIR SYSTEM · VR / WEB'
        : 'SISTEMA DE REPARACIÓN ORBITAL VR / WEB',
    98,
    1214,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9AA7B4';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(new Date().toLocaleDateString(locale), W - 98, 1214);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cabina-critica-report-${rank.grade.toLowerCase()}-${snap.score}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}
