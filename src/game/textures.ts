import * as THREE from 'three';

function finishColorTexture(canvas: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createPanelTexture(baseHex: string, seamHex: string, maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed / powder-coat grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = Math.random() * 0.035;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(20,30,40,${alpha})`;
    ctx.fillRect(x, y, 2 + Math.random() * 6, 1.5);
  }

  // Beveled retro industrial panel grid
  ctx.strokeStyle = seamHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.beginPath();
  ctx.moveTo(size / 2, 10);
  ctx.lineTo(size / 2, size - 10);
  ctx.moveTo(10, size / 2);
  ctx.lineTo(size - 10, size / 2);
  ctx.stroke();

  // Inner highlight bevels
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, size / 2 - 22, size / 2 - 22);
  ctx.strokeRect(size / 2 + 8, 14, size / 2 - 22, size / 2 - 22);
  ctx.strokeRect(14, size / 2 + 8, size / 2 - 22, size / 2 - 22);
  ctx.strokeRect(size / 2 + 8, size / 2 + 8, size / 2 - 22, size / 2 - 22);

  // Corner rivets
  const rivets = [
    [28, 28], [size / 2 - 18, 28], [size / 2 + 18, 28], [size - 28, 28],
    [28, size / 2 - 18], [size / 2 - 18, size / 2 - 18], [size / 2 + 18, size / 2 - 18], [size - 28, size / 2 - 18],
    [28, size / 2 + 18], [size / 2 - 18, size / 2 + 18], [size / 2 + 18, size / 2 + 18], [size - 28, size / 2 + 18],
    [28, size - 28], [size / 2 - 18, size - 28], [size / 2 + 18, size - 28], [size - 28, size - 28],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = 'rgba(25,35,45,0.45)';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(rx - 1.5, ry - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finishColorTexture(c, maxAniso);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createHazardStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#EAB308';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#1F2A36';
  for (let x = -128; x < 640; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x - 16, 128);
    ctx.lineTo(x - 48, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = finishColorTexture(c, maxAniso);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createFloorGrateTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2D3A47';
  ctx.fillRect(0, 0, size, size);

  // Diagonal tread plate bumps
  for (let y = 16; y < size; y += 32) {
    for (let x = 16; x < size; x += 32) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) % 64 === 0 ? 1 : -1) * Math.PI / 4);
      ctx.fillStyle = '#405060';
      ctx.fillRect(-10, -3, 20, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-9, -3, 18, 2);
      ctx.restore();
    }
  }
  const tex = finishColorTexture(c, maxAniso);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createPlanetTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#4FA9C6');
  grad.addColorStop(0.28, '#2B6CB0');
  grad.addColorStop(0.55, '#1E5B94');
  grad.addColorStop(0.82, '#3A8DB3');
  grad.addColorStop(1, '#DCEAF2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stylized warm cream/ochre continents (retro poster aesthetic)
  ctx.fillStyle = '#D9B882';
  const blobs = [
    [180, 210, 110, 58],
    [255, 250, 75, 42],
    [540, 180, 140, 65],
    [650, 255, 95, 48],
    [840, 310, 120, 52],
    [400, 360, 90, 38],
  ];
  for (const [bx, by, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#56A078';
  for (const [bx, by, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(bx - 12, by - 6, rx * 0.65, ry * 0.55, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sweeping white orbital cloud bands
  ctx.fillStyle = 'rgba(247, 245, 238, 0.72)';
  for (let i = 0; i < 24; i++) {
    const cx = Math.random() * w;
    const cy = 40 + Math.random() * (h - 80);
    const rw = 65 + Math.random() * 140;
    const rh = 8 + Math.random() * 16;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, (Math.random() - 0.5) * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  return finishColorTexture(c, maxAniso);
}

export function createStationLabelTexture(
  code: string,
  title: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1F2A36';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 92, 128);

  ctx.fillStyle = '#102338';
  ctx.font = '700 62px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 46, 68);

  ctx.fillStyle = '#E7E5DF';
  ctx.font = '700 44px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 114, 68);

  ctx.strokeStyle = 'rgba(231,229,223,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 120);

  return finishColorTexture(c, maxAniso);
}

export function createGaugeDialTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#F2EFE6';
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fill();

  // Colored pressure arc
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#16A34A';
  ctx.beginPath();
  ctx.arc(cx, cy, 86, start, start + sweep * 0.45);
  ctx.stroke();

  ctx.strokeStyle = '#EAB308';
  ctx.beginPath();
  ctx.arc(cx, cy, 86, start + sweep * 0.45, start + sweep * 0.72);
  ctx.stroke();

  ctx.strokeStyle = '#D63638';
  ctx.beginPath();
  ctx.arc(cx, cy, 86, start + sweep * 0.72, start + sweep);
  ctx.stroke();

  // Tick marks
  ctx.strokeStyle = '#1F2A36';
  for (let i = 0; i <= 10; i++) {
    const a = start + (sweep * i) / 10;
    ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66);
    ctx.lineTo(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102);
    ctx.stroke();
  }

  ctx.fillStyle = '#1F2A36';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BAR', cx, cy + 56);

  return finishColorTexture(c, maxAniso);
}

export function createClipboardTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F7F5EE';
  ctx.fillRect(0, 0, 256, 320);

  ctx.fillStyle = '#F26419';
  ctx.fillRect(0, 0, 256, 44);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "Chakra Petch", sans-serif';
  ctx.fillText('LISTA TURNO', 22, 29);

  const items = ['1. CINTA FUGA', '2. FUSIBLE', '3. VALVULA', '4. DISYUNTOR'];
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  items.forEach((label, idx) => {
    const y = 92 + idx * 48;
    ctx.strokeStyle = '#1F2A36';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, y - 16, 22, 22);
    ctx.fillStyle = '#1F2A36';
    ctx.fillText(label, 58, y + 2);
  });

  ctx.fillStyle = '#D63638';
  ctx.font = '700 18px "Chakra Petch", sans-serif';
  ctx.fillText('NO ENTRAR EN PANICO', 24, 292);
  return finishColorTexture(c, maxAniso);
}

export function createBulkheadDisplayCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function drawBulkheadDisplay(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  timeLeft: number,
  integrity: number,
  faultCount: number,
  phase: 'title' | 'playing' | 'paused' | 'ended',
  lang: 'es' | 'en' = 'es',
  chaosLabel: string | null = null,
): void {
  const isEn = lang === 'en';
  const w = 512;
  const h = 128;
  ctx.fillStyle = '#151E28';
  ctx.fillRect(0, 0, w, h);

  // Subtle retro grid lines
  ctx.strokeStyle = 'rgba(231,229,223,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Time readout
  const urgent = phase === 'playing' && timeLeft <= 15;
  ctx.fillStyle = '#9AA7B4';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(isEn ? 'SHIFT' : 'TURNO', 26, 34);

  ctx.fillStyle = urgent ? '#F26419' : '#E7E5DF';
  ctx.font = '700 66px "IBM Plex Mono", monospace';
  const secs = Math.max(0, Math.ceil(timeLeft));
  ctx.fillText(`${secs.toString().padStart(2, '0')}s`, 24, 98);

  // Integrity bar
  ctx.fillStyle = '#9AA7B4';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText(`${isEn ? 'HULL' : 'CASCO'} ${Math.round(integrity)}%`, 200, 34);

  ctx.fillStyle = '#25313E';
  ctx.fillRect(200, 48, 286, 26);
  const ratio = Math.max(0, Math.min(1, integrity / 100));
  ctx.fillStyle = ratio > 0.55 ? '#16A34A' : ratio > 0.25 ? '#EAB308' : '#D63638';
  ctx.fillRect(200, 48, 286 * ratio, 26);

  // Fault / Chaos indicator text
  ctx.fillStyle = chaosLabel ? '#F26419' : faultCount > 0 ? '#EAB308' : '#16A34A';
  ctx.font = '700 20px "Chakra Petch", sans-serif';
  const statusMsg = chaosLabel
    ? chaosLabel.toUpperCase().slice(0, 22)
    : phase === 'title'
      ? isEn
        ? 'READY FOR LAUNCH'
        : 'LISTO PARA DESPEGUE'
      : faultCount === 0
        ? isEn
          ? 'SYSTEMS STABLE'
          : 'SISTEMAS ESTABLES'
        : isEn
          ? `${faultCount} ACTIVE FAULT${faultCount > 1 ? 'S' : ''}`
          : `${faultCount} AVERIA${faultCount > 1 ? 'S' : ''} ACTIVA${faultCount > 1 ? 'S' : ''}`;
  ctx.fillText(statusMsg, 200, 102);

  texture.needsUpdate = true;
}

export function createStickerTexture(
  shortText: string,
  bgHex: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Transparent edges for a crisp die-cut vinyl sticker feel
  ctx.clearRect(0, 0, w, h);

  // Outer white vinyl outline
  ctx.fillStyle = '#F4F2EC';
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 16);
  ctx.fill();

  // Inner colored badge body
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(14, 14, w - 28, h - 28, 12);
  ctx.fill();

  // Top & bottom subtle industrial accent strip
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(22, 22, w - 44, 8);
  ctx.fillRect(22, h - 30, w - 44, 8);
  ctx.globalAlpha = 1;

  // Main bold sticker lettering
  ctx.fillStyle = accentHex;
  ctx.font = '700 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortText, w / 2, h / 2 + 2);

  // Subtle scuff marks for NASA-punk authenticity
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 18; i++) {
    ctx.fillRect(20 + ((i * 37) % (w - 40)), 18 + ((i * 23) % (h - 36)), 10, 2);
  }

  return finishColorTexture(c, maxAniso);
}

export function createCoffeeStainTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawBlob = (x: number, y: number, r: number, alpha: number) => {
    const grad = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    grad.addColorStop(0, `rgba(74, 38, 16, ${alpha * 0.85})`);
    grad.addColorStop(0.65, `rgba(92, 48, 20, ${alpha * 0.72})`);
    grad.addColorStop(0.88, `rgba(54, 26, 10, ${alpha * 0.92})`);
    grad.addColorStop(1, 'rgba(54, 26, 10, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Main espresso impact splash + organic droplets + gravity drips
  drawBlob(248, 230, 118, 0.82);
  drawBlob(165, 195, 58, 0.75);
  drawBlob(335, 270, 68, 0.72);
  drawBlob(295, 155, 42, 0.7);
  drawBlob(195, 315, 44, 0.68);
  drawBlob(388, 185, 24, 0.72);
  drawBlob(112, 275, 28, 0.66);
  drawBlob(245, 365, 22, 0.62);

  // Drip streaks running downward
  const drips = [
    [225, 270, 16, 130],
    [325, 285, 12, 115],
    [168, 235, 10, 90],
  ];
  for (const [dx, dy, dw, dh] of drips) {
    const g = ctx.createLinearGradient(dx, dy, dx, dy + dh);
    g.addColorStop(0, 'rgba(72, 36, 15, 0.78)');
    g.addColorStop(0.85, 'rgba(58, 28, 11, 0.65)');
    g.addColorStop(1, 'rgba(58, 28, 11, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(dx - dw / 2, dy, dw, dh, dw / 2);
    ctx.fill();
  }

  return finishColorTexture(c, maxAniso);
}

export function createFloorMatTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle VR room-scale cockpit orientation ring
  ctx.strokeStyle = 'rgba(242, 100, 25, 0.55)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(231, 229, 223, 0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Forward arrow chevron pointing toward console
  ctx.fillStyle = 'rgba(234, 179, 8, 0.72)';
  ctx.beginPath();
  ctx.moveTo(256, 56);
  ctx.lineTo(286, 102);
  ctx.lineTo(226, 102);
  ctx.closePath();
  ctx.fill();

  return finishColorTexture(c, maxAniso);
}

