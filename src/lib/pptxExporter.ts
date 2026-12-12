import pptxgen from 'pptxgenjs';
import { VDRDocument, VDRSlide } from '../types/vdr';

export interface PPTXExportOptions {
  theme?: 'dark' | 'light';
  includeSpeakerNotes?: boolean;
  watermarkText?: string;
  author?: string;
}

/**
 * Builds and downloads a PowerPoint (.pptx) file adhering to Sequoia Capital pitch deck standards.
 */
export async function exportDeckToPowerPoint(
  document: VDRDocument,
  options: PPTXExportOptions = {}
): Promise<void> {
  const {
    theme = 'dark',
    includeSpeakerNotes = true,
    author = 'RainMaker AI'
  } = options;

  const pres = new pptxgen();
  pres.layout = 'LAYOUT_16x9';
  pres.title = document.title;
  pres.subject = 'Sequoia Capital Model Pitch Deck';
  pres.author = author;
  pres.company = document.title;

  const isDark = theme === 'dark';

  // Palette definitions
  const colors = {
    bg: isDark ? '090E1A' : 'FFFFFF',
    cardBg: isDark ? '131B2E' : 'F8FAFC',
    cardBorder: isDark ? '1E293B' : 'E2E8F0',
    textPrimary: isDark ? 'FFFFFF' : '0F172A',
    textSecondary: isDark ? '94A3B8' : '64748B',
    accentBlue: '2563EB',
    accentSky: '38BDF8',
    accentEmerald: '10B981',
    accentAmber: 'F59E0B',
    accentIndigo: '6366F1',
    headerBadgeBg: isDark ? '1E293B' : 'E0E7FF',
    headerBadgeText: isDark ? '38BDF8' : '1E40AF',
  };

  const slides: VDRSlide[] = document.slides && document.slides.length > 0
    ? document.slides
    : [];

  if (slides.length === 0) {
    const emptySlide = pres.addSlide();
    emptySlide.background = { color: colors.bg };
    emptySlide.addText(document.title, {
      x: 1,
      y: 2.5,
      w: 8,
      h: 1,
      fontSize: 28,
      bold: true,
      color: colors.textPrimary,
    });
    await pres.writeFile({ fileName: `${sanitizeFilename(document.title)}.pptx` });
    return;
  }

  slides.forEach((slideData, idx) => {
    const slide = pres.addSlide();
    slide.background = { color: colors.bg };

    // 1. Top Header Banner
    const slideNumStr = String(idx + 1).padStart(2, '0');
    const totalSlidesStr = String(slides.length).padStart(2, '0');
    const categoryName = slideData.slideType
      ? slideData.slideType.replace(/_/g, ' ').toUpperCase()
      : 'VENTURE OVERVIEW';

    // Top Category & Framework Pill
    slide.addText(
      `SEQUOIA CAPITAL MODEL  |  SLIDE ${slideNumStr} OF ${totalSlidesStr}  •  ${categoryName}`,
      {
        x: 0.8,
        y: 0.45,
        w: 8.5,
        h: 0.35,
        fontSize: 10,
        bold: true,
        fontFace: 'Arial',
        color: colors.headerBadgeText,
        rectRadius: 0.1,
      }
    );

    // Document / Company Title in Top Right
    slide.addText(document.title.toUpperCase(), {
      x: 8.0,
      y: 0.45,
      w: 4.5,
      h: 0.35,
      fontSize: 10,
      fontFace: 'Arial',
      align: 'right',
      color: colors.textSecondary,
    });

    // Main Slide Headline
    slide.addText(slideData.title, {
      x: 0.8,
      y: 0.85,
      w: 11.5,
      h: 0.7,
      fontSize: 24,
      bold: true,
      fontFace: 'Arial',
      color: colors.textPrimary,
    });

    // Subtitle / Thesis Punchline
    if (slideData.subtitle) {
      slide.addText(slideData.subtitle, {
        x: 0.8,
        y: 1.55,
        w: 11.5,
        h: 0.45,
        fontSize: 13,
        fontFace: 'Arial',
        color: colors.textSecondary,
      });
    }

    const contentStartY = slideData.subtitle ? 2.15 : 1.75;

    // Slide Content Rendering based on Slide Type
    renderSlideContent(slide, slideData, contentStartY, colors);

    // Speaker Notes for VC Pitch
    if (includeSpeakerNotes && slideData.speakerNotes) {
      slide.addNotes(
        `[SEQUOIA PITCH GUIDANCE - SLIDE ${slideNumStr}: ${slideData.title}]\n\n${slideData.speakerNotes}`
      );
    }
  });

  const cleanName = sanitizeFilename(document.title || 'Sequoia_Capital_Pitch_Deck');
  await pres.writeFile({ fileName: `${cleanName}.pptx` });
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50);
}

function renderSlideContent(
  slide: any,
  slideData: VDRSlide,
  startY: number,
  colors: Record<string, string>
) {
  const highlights = slideData.keyHighlights || [];
  const metrics = slideData.metrics || [];

  // 1. TITLE / HERO SLIDE
  if (slideData.slideType === 'title') {
    // Large Mission Card
    slide.addShape('rect', {
      x: 0.8,
      y: startY,
      w: 11.7,
      h: 2.2,
      fill: { color: colors.cardBg },
      line: { color: colors.cardBorder, width: 1 },
      rectRadius: 0.15,
    });

    slide.addText('CORE VENTURE THESIS & COMPANY PURPOSE', {
      x: 1.1,
      y: startY + 0.2,
      w: 11.0,
      h: 0.3,
      fontSize: 10,
      bold: true,
      color: colors.accentSky,
    });

    const missionText = highlights[0] || 'Enterprise autonomous compliance and intelligence platform.';
    slide.addText(missionText, {
      x: 1.1,
      y: startY + 0.55,
      w: 11.0,
      h: 0.9,
      fontSize: 16,
      bold: true,
      color: colors.textPrimary,
    });

    if (highlights.length > 1) {
      slide.addText(highlights.slice(1).join('  •  '), {
        x: 1.1,
        y: startY + 1.55,
        w: 11.0,
        h: 0.45,
        fontSize: 11,
        color: colors.textSecondary,
      });
    }

    // Metrics Row at Bottom
    if (metrics.length > 0) {
      const cardW = 11.7 / Math.min(metrics.length, 4) - 0.2;
      metrics.slice(0, 4).forEach((m, idx) => {
        const mx = 0.8 + idx * (cardW + 0.25);
        const my = startY + 2.45;

        slide.addShape('rect', {
          x: mx,
          y: my,
          w: cardW,
          h: 1.7,
          fill: { color: colors.cardBg },
          line: { color: colors.cardBorder, width: 1 },
          rectRadius: 0.12,
        });

        slide.addText(m.label.toUpperCase(), {
          x: mx + 0.2,
          y: my + 0.2,
          w: cardW - 0.4,
          h: 0.25,
          fontSize: 9,
          bold: true,
          color: colors.textSecondary,
        });

        slide.addText(m.value, {
          x: mx + 0.2,
          y: my + 0.5,
          w: cardW - 0.4,
          h: 0.65,
          fontSize: 22,
          bold: true,
          color: colors.accentEmerald,
        });

        if (m.change || m.subtext) {
          slide.addText(m.change || m.subtext || '', {
            x: mx + 0.2,
            y: my + 1.2,
            w: cardW - 0.4,
            h: 0.35,
            fontSize: 10,
            color: m.change ? colors.accentSky : colors.textSecondary,
          });
        }
      });
    }
    return;
  }

  // 2. PROBLEM / SOLUTION / WHY NOW / COMPETITION / TEAM SLIDES
  const hasMetrics = metrics.length > 0;
  const leftColW = hasMetrics ? 7.2 : 11.7;

  // Highlights / Key Points Column
  const boxHeight = 4.4;
  slide.addShape('rect', {
    x: 0.8,
    y: startY,
    w: leftColW,
    h: boxHeight,
    fill: { color: colors.cardBg },
    line: { color: colors.cardBorder, width: 1 },
    rectRadius: 0.15,
  });

  const sectionLabel =
    slideData.slideType === 'problem' ? 'ACUTE MARKET PAIN POINTS' :
    slideData.slideType === 'solution' ? 'PROPRIETARY BREAKTHROUGH & 10X VALUE PROP' :
    slideData.slideType === 'why_now' ? 'MACRO INFLECTION POINTS & TIMING DRIVERS' :
    slideData.slideType === 'competition' ? 'DEFENSIVE MOATS & UNFAIR ADVANTAGES' :
    slideData.slideType === 'team' ? 'FOUNDERS & DOMAIN LEADERSHIP' :
    'KEY STRATEGIC HIGHLIGHTS';

  slide.addText(sectionLabel, {
    x: 1.1,
    y: startY + 0.2,
    w: leftColW - 0.6,
    h: 0.3,
    fontSize: 10,
    bold: true,
    color: colors.accentSky,
  });

  // Render Highlights with visual cards or bullets
  highlights.forEach((h, hIdx) => {
    const itemY = startY + 0.6 + hIdx * 1.1;
    if (itemY > startY + boxHeight - 0.9) return;

    // Bullet tag
    slide.addShape('rect', {
      x: 1.1,
      y: itemY + 0.05,
      w: 0.35,
      h: 0.35,
      fill: { color: colors.accentBlue },
      rectRadius: 0.05,
    });

    slide.addText(String(hIdx + 1), {
      x: 1.1,
      y: itemY + 0.05,
      w: 0.35,
      h: 0.35,
      fontSize: 10,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
    });

    // Content
    const [boldPart, ...restPart] = h.includes(':') ? h.split(':') : ['', h];
    const textToDisplay = boldPart ? `${boldPart}: ${restPart.join(':')}` : h;

    slide.addText(textToDisplay, {
      x: 1.6,
      y: itemY,
      w: leftColW - 1.1,
      h: 0.95,
      fontSize: 12,
      color: colors.textPrimary,
      bullet: false,
    });
  });

  // Right Column: Metric Callouts / Visual Highlights
  if (hasMetrics) {
    const rightX = 8.3;
    const rightW = 4.2;
    const metricCardH = Math.min(boxHeight / metrics.length - 0.15, 1.35);

    metrics.forEach((m, mIdx) => {
      const my = startY + mIdx * (metricCardH + 0.15);
      if (my + metricCardH > startY + boxHeight + 0.1) return;

      slide.addShape('rect', {
        x: rightX,
        y: my,
        w: rightW,
        h: metricCardH,
        fill: { color: colors.cardBg },
        line: { color: colors.cardBorder, width: 1 },
        rectRadius: 0.12,
      });

      slide.addText(m.label.toUpperCase(), {
        x: rightX + 0.25,
        y: my + 0.15,
        w: rightW - 0.5,
        h: 0.25,
        fontSize: 9,
        bold: true,
        color: colors.textSecondary,
      });

      slide.addText(m.value, {
        x: rightX + 0.25,
        y: my + 0.42,
        w: rightW - 0.5,
        h: 0.5,
        fontSize: 20,
        bold: true,
        color: colors.accentEmerald,
      });

      if (m.change || m.subtext) {
        slide.addText(m.change || m.subtext || '', {
          x: rightX + 0.25,
          y: my + 0.95,
          w: rightW - 0.5,
          h: 0.25,
          fontSize: 9,
          color: m.change ? colors.accentSky : colors.textSecondary,
        });
      }
    });
  }
}
