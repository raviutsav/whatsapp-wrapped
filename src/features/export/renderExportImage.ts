import type { ExportCardPayload, ExportSummaryPayload } from './privacySanitizer';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1920;
const SUMMARY_WIDTH = 1080;
const SUMMARY_HEIGHT = 1560;

const COLORS = {
  bgPrimary: '#0B141A',
  bgSecondary: '#111B21',
  bgCard: '#202C33',
  green: '#25D366',
  teal: '#00A884',
  textPrimary: '#E9EDEF',
  textSecondary: '#8696A0',
  textMuted: '#667781',
  border: 'rgba(134, 150, 160, 0.22)',
} as const;

const FONT_STACK = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  const lines: string[] = [];
  let current = words[0] ?? '';

  for (let i = 1; i < words.length; i += 1) {
    const word = words[i];
    if (!word) {
      continue;
    }
    const candidate = `${current} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines;
}

function drawBackgroundAndBranding(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  accentHex: string,
): void {
  ctx.fillStyle = COLORS.bgPrimary;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width / 2,
    0,
    40,
    width / 2,
    0,
    width * 0.85,
  );
  glow.addColorStop(0, accentHex);
  glow.addColorStop(1, 'rgba(11, 20, 26, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height * 0.55);

  // Subtle footer branding
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `600 26px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('Made with WhatsApp Wrapped', width / 2, height - 72);

  // Accent dot above branding
  ctx.fillStyle = COLORS.green;
  ctx.beginPath();
  ctx.arc(width / 2, height - 118, 6, 0, Math.PI * 2);
  ctx.fill();
}

export function renderCardToCanvas(payload: ExportCardPayload): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  const accentGlowMap: Record<ExportCardPayload['accentTone'], string> = {
    green: 'rgba(37, 211, 102, 0.22)',
    teal: 'rgba(0, 168, 132, 0.22)',
    amber: 'rgba(245, 158, 11, 0.18)',
    violet: 'rgba(139, 92, 246, 0.20)',
  };

  drawBackgroundAndBranding(
    ctx,
    CARD_WIDTH,
    CARD_HEIGHT,
    accentGlowMap[payload.accentTone],
  );

  // Eyebrow
  ctx.fillStyle = COLORS.green;
  ctx.font = `700 30px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    fitText(ctx, payload.eyebrow.toUpperCase(), CARD_WIDTH - 140),
    CARD_WIDTH / 2,
    300,
  );

  // Headline
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = `800 88px ${FONT_STACK}`;
  const headlineLines = wrapTextLines(ctx, payload.headline, CARD_WIDTH - 160);
  let y = 420;
  for (const line of headlineLines.slice(0, 3)) {
    ctx.fillText(line, CARD_WIDTH / 2, y);
    y += 104;
  }

  // Description
  if (payload.description) {
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = `500 38px ${FONT_STACK}`;
    const descLines = wrapTextLines(ctx, payload.description, CARD_WIDTH - 180);
    y += 32;
    for (const line of descLines.slice(0, 4)) {
      ctx.fillText(line, CARD_WIDTH / 2, y);
      y += 54;
    }
  }

  // Metrics / Leaderboard / Awards visual section
  if (payload.metrics.length > 0) {
    const startY = Math.max(y + 60, 900);
    const boxWidth = CARD_WIDTH - 160;
    const isLeaderboard = payload.slideId === 'group-balance';
    const boxHeight = isLeaderboard ? 148 : 136;
    const gap = 22;

    payload.metrics.slice(0, 5).forEach((item, idx) => {
      const boxY = startY + idx * (boxHeight + gap);
      drawRoundedRect(ctx, 80, boxY, boxWidth, boxHeight, 28);
      ctx.fillStyle = COLORS.bgCard;
      ctx.fill();
      ctx.strokeStyle = idx === 0 && isLeaderboard ? COLORS.green : COLORS.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = isLeaderboard ? COLORS.textPrimary : COLORS.textSecondary;
      ctx.font = `${isLeaderboard ? 600 : 500} 30px ${FONT_STACK}`;
      ctx.fillText(
        fitText(ctx, item.label, boxWidth - 260),
        124,
        boxY + (isLeaderboard ? 64 : 78),
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.green;
      ctx.font = `700 36px ${FONT_STACK}`;
      ctx.fillText(
        fitText(ctx, item.value, 220),
        CARD_WIDTH - 124,
        boxY + (isLeaderboard ? 64 : 80),
      );

      if (isLeaderboard) {
        const pct = Math.min(100, Math.max(4, Number.parseFloat(item.value) || 0));
        const trackW = boxWidth - 88;
        drawRoundedRect(ctx, 124, boxY + 94, trackW, 14, 7);
        ctx.fillStyle = COLORS.bgSecondary;
        ctx.fill();

        drawRoundedRect(ctx, 124, boxY + 94, (trackW * pct) / 100, 14, 7);
        ctx.fillStyle = idx === 0 ? COLORS.green : COLORS.teal;
        ctx.fill();
      }
    });
  }

  return canvas;
}

export function renderSummaryToCanvas(payload: ExportSummaryPayload): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SUMMARY_WIDTH;
  canvas.height = SUMMARY_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  drawBackgroundAndBranding(
    ctx,
    SUMMARY_WIDTH,
    SUMMARY_HEIGHT,
    'rgba(37, 211, 102, 0.24)',
  );

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.green;
  ctx.font = `700 28px ${FONT_STACK}`;
  ctx.fillText(
    fitText(ctx, payload.periodLabel.toUpperCase(), SUMMARY_WIDTH - 140),
    SUMMARY_WIDTH / 2,
    130,
  );

  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = `800 64px ${FONT_STACK}`;
  ctx.fillText(
    fitText(ctx, payload.title, SUMMARY_WIDTH - 140),
    SUMMARY_WIDTH / 2,
    215,
  );

  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = `500 32px ${FONT_STACK}`;
  const headlineLines = wrapTextLines(ctx, payload.headline, SUMMARY_WIDTH - 160);
  let y = 278;
  for (const line of headlineLines.slice(0, 2)) {
    ctx.fillText(line, SUMMARY_WIDTH / 2, y);
    y += 44;
  }

  // 2-column highlight grid
  const gridStartY = 400;
  const colGap = 28;
  const rowGap = 24;
  const cardW = (SUMMARY_WIDTH - 160 - colGap) / 2;
  const cardH = 160;

  payload.highlights.slice(0, 6).forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 80 + col * (cardW + colGap);
    const cardY = gridStartY + row * (cardH + rowGap);

    drawRoundedRect(ctx, x, cardY, cardW, cardH, 26);
    ctx.fillStyle = COLORS.bgCard;
    ctx.fill();
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = `500 26px ${FONT_STACK}`;
    ctx.fillText(fitText(ctx, item.label, cardW - 64), x + 32, cardY + 56);

    ctx.fillStyle = COLORS.textPrimary;
    ctx.font = `800 42px ${FONT_STACK}`;
    ctx.fillText(fitText(ctx, item.value, cardW - 64), x + 32, cardY + 118);
  });

  // Top awards strip
  if (payload.topAwards.length > 0) {
    const awardsY = 980;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.green;
    ctx.font = `700 26px ${FONT_STACK}`;
    ctx.fillText('WRAPPED AWARDS', 80, awardsY);

    payload.topAwards.slice(0, 4).forEach((award, idx) => {
      const rowY = awardsY + 30 + idx * 86;
      drawRoundedRect(ctx, 80, rowY, SUMMARY_WIDTH - 160, 72, 20);
      ctx.fillStyle = COLORS.bgSecondary;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.textPrimary;
      ctx.font = `600 28px ${FONT_STACK}`;
      ctx.fillText(
        fitText(ctx, `${award.title} — ${award.winner}`, SUMMARY_WIDTH - 420),
        112,
        rowY + 46,
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.green;
      ctx.font = `600 26px ${FONT_STACK}`;
      ctx.fillText(
        fitText(ctx, award.metricValue, 220),
        SUMMARY_WIDTH - 112,
        rowY + 46,
      );
    });
  }

  return canvas;
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to encode PNG image.'));
          }
        },
        'image/png',
        1.0,
      );
      return;
    }

    reject(new Error('Canvas PNG export is not supported in this browser.'));
  });
}
