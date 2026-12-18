import {
  AttendanceSession,
  GuruWaliAssignment,
  GuruWaliRecord,
  StudentGrade,
  TeachingAgenda,
  getTeacherHomeroomClass,
  getTeacherPosition,
  isHomeroomTeacher,
} from '../types';
import { TeacherJournalMetrics } from './journalMetrics';

export interface JournalReportSections {
  summary: boolean;
  grades: boolean;
  attendance: boolean;
  agenda: boolean;
  guruWali: boolean;
}

export interface ExportTeacherJournalPdfParams {
  schoolName: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  wakasekName: string;
  wakasekNip: string;
  metrics: TeacherJournalMetrics;
  grades: StudentGrade[];
  sessions: AttendanceSession[];
  agendas: TeachingAgenda[];
  guruWaliAssignment: GuruWaliAssignment | null;
  guruWaliRecords: GuruWaliRecord[];
  sections: JournalReportSections;
  subjectLabel?: string;
}

export interface ExportAllTeachersJournalPdfParams {
  schoolName: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  wakasekName: string;
  wakasekNip: string;
  teacherMetrics: TeacherJournalMetrics[];
  targetMeetings: number;
}

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 36;
const MARGIN_TOP = 38;
const MARGIN_BOTTOM = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

function toPdfSafeAscii(input: string | number | null | undefined): string {
  const str = String(input ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022|\u00b7/g, ' - ')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u00a0/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ');
  return str.replace(/\s+/g, ' ').trim();
}

function escapePdfLiteral(text: string): string {
  return toPdfSafeAscii(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function estimateTextWidth(text: string, fontSize: number, bold = false): number {
  const safe = toPdfSafeAscii(text);
  let factor = 0;
  for (let i = 0; i < safe.length; i++) {
    const ch = safe[i];
    if ('ilIj.,:;|!'.includes(ch)) factor += 0.28;
    else if ('ft r'.includes(ch)) factor += 0.34;
    else if ('MWm@'.includes(ch)) factor += 0.82;
    else if (ch >= 'A' && ch <= 'Z') factor += 0.66;
    else if (ch >= '0' && ch <= '9') factor += 0.56;
    else factor += 0.52;
  }
  return factor * fontSize * (bold ? 1.06 : 1.0);
}

function wrapLines(text: string, maxWidth: number, fontSize: number, bold = false): string[] {
  const clean = toPdfSafeAscii(text);
  if (!clean) return ['-'];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushOversizedWord = (word: string) => {
    let chunk = '';
    for (let i = 0; i < word.length; i++) {
      const next = chunk + word[i];
      if (estimateTextWidth(next, fontSize, bold) > maxWidth && chunk) {
        lines.push(chunk);
        chunk = word[i];
      } else {
        chunk = next;
      }
    }
    if (chunk) current = chunk;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize, bold) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (estimateTextWidth(word, fontSize, bold) > maxWidth) {
        current = '';
        pushOversizedWord(word);
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['-'];
}

interface PdfColumn {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
}

type RgbColor = [number, number, number];

class PdfDocumentBuilder {
  private pages: string[][] = [[]];
  private cursorY = PAGE_H - MARGIN_TOP;

  private get cmds(): string[] {
    return this.pages[this.pages.length - 1];
  }

  public addPage(): void {
    this.pages.push([]);
    this.cursorY = PAGE_H - MARGIN_TOP;
  }

  public ensureSpace(neededHeight: number): void {
    if (this.cursorY - neededHeight < MARGIN_BOTTOM) {
      this.addPage();
    }
  }

  public getY(): number {
    return this.cursorY;
  }

  public moveY(delta: number): void {
    this.cursorY -= delta;
  }

  private rgbFill(c: RgbColor): string {
    return `${(c[0] / 255).toFixed(3)} ${(c[1] / 255).toFixed(3)} ${(c[2] / 255).toFixed(3)} rg`;
  }

  private rgbStroke(c: RgbColor): string {
    return `${(c[0] / 255).toFixed(3)} ${(c[1] / 255).toFixed(3)} ${(c[2] / 255).toFixed(3)} RG`;
  }

  public rect(
    x: number,
    topY: number,
    w: number,
    h: number,
    options?: { fill?: RgbColor; stroke?: RgbColor; lineWidth?: number }
  ): void {
    const bottomY = topY - h;
    const parts: string[] = ['q'];
    if (options?.lineWidth) parts.push(`${options.lineWidth.toFixed(2)} w`);
    if (options?.fill) parts.push(this.rgbFill(options.fill));
    if (options?.stroke) parts.push(this.rgbStroke(options.stroke));
    parts.push(`${x.toFixed(2)} ${bottomY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (options?.fill && options?.stroke) parts.push('B');
    else if (options?.fill) parts.push('f');
    else parts.push('S');
    parts.push('Q');
    this.cmds.push(parts.join('\n'));
  }

  public line(x1: number, y1: number, x2: number, y2: number, stroke: RgbColor, lineWidth = 0.7): void {
    this.cmds.push(
      `q ${lineWidth.toFixed(2)} w ${this.rgbStroke(stroke)} ${x1.toFixed(2)} ${y1.toFixed(
        2
      )} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`
    );
  }

  public text(
    str: string,
    x: number,
    y: number,
    options?: { size?: number; bold?: boolean; color?: RgbColor; align?: 'left' | 'center' | 'right'; boxWidth?: number }
  ): void {
    const size = options?.size ?? 9;
    const bold = options?.bold ?? false;
    const color = options?.color ?? [15, 23, 42];
    const align = options?.align ?? 'left';
    const fontKey = bold ? '/F2' : '/F1';
    const safeText = toPdfSafeAscii(str);

    let drawX = x;
    if (align !== 'left' && options?.boxWidth !== undefined) {
      const w = estimateTextWidth(safeText, size, bold);
      if (align === 'center') drawX = x + Math.max(0, (options.boxWidth - w) / 2);
      else if (align === 'right') drawX = x + Math.max(0, options.boxWidth - w);
    }

    this.cmds.push(
      `q ${this.rgbFill(color)} BT ${fontKey} ${size.toFixed(1)} Tf ${drawX.toFixed(2)} ${y.toFixed(
        2
      )} Td (${escapePdfLiteral(safeText)}) Tj ET Q`
    );
  }

  public drawHeaderBanner(title: string, schoolName: string, subtitle: string, printedDate: string): void {
    this.rect(MARGIN_X, this.cursorY, CONTENT_W, 56, {
      fill: [15, 23, 42],
    });
    this.text(schoolName.toUpperCase(), MARGIN_X + 14, this.cursorY - 18, {
      size: 9,
      bold: true,
      color: [110, 231, 183],
    });
    this.text(title, MARGIN_X + 14, this.cursorY - 34, {
      size: 13.5,
      bold: true,
      color: [255, 255, 255],
    });
    this.text(subtitle, MARGIN_X + 14, this.cursorY - 47, {
      size: 8.5,
      color: [203, 213, 225],
    });
    this.text(`Dicetak: ${printedDate}`, MARGIN_X, this.cursorY - 18, {
      size: 8,
      color: [203, 213, 225],
      align: 'right',
      boxWidth: CONTENT_W - 14,
    });
    this.cursorY -= 68;
  }

  public drawSectionHeader(title: string, rightNote?: string): void {
    this.ensureSpace(34);
    this.rect(MARGIN_X, this.cursorY, 3.5, 13, { fill: [16, 185, 129] });
    this.text(title, MARGIN_X + 9, this.cursorY - 10, {
      size: 10.5,
      bold: true,
      color: [15, 23, 42],
    });
    if (rightNote) {
      this.text(rightNote, MARGIN_X, this.cursorY - 10, {
        size: 8,
        color: [100, 116, 139],
        align: 'right',
        boxWidth: CONTENT_W,
      });
    }
    this.line(MARGIN_X, this.cursorY - 16, MARGIN_X + CONTENT_W, this.cursorY - 16, [203, 213, 225], 0.7);
    this.cursorY -= 24;
  }

  public drawKeyValueBox(rows: [string, string][]): void {
    const colW = CONTENT_W / 2;
    const rowH = 16;
    const half = Math.ceil(rows.length / 2);
    const totalH = half * rowH + 14;
    this.ensureSpace(totalH + 6);

    this.rect(MARGIN_X, this.cursorY, CONTENT_W, totalH, {
      fill: [248, 250, 252],
      stroke: [226, 232, 240],
      lineWidth: 0.7,
    });

    rows.forEach(([label, value], idx) => {
      const col = idx < half ? 0 : 1;
      const r = idx < half ? idx : idx - half;
      const x = MARGIN_X + col * colW + 10;
      const y = this.cursorY - 17 - r * rowH;
      this.text(`${label}:`, x, y, { size: 8, bold: true, color: [71, 85, 105] });
      const truncated =
        wrapLines(value, colW - 96, 8.2, false)[0] || '-';
      this.text(truncated, x + 82, y, { size: 8.2, color: [15, 23, 42] });
    });

    this.cursorY -= totalH + 12;
  }

  public drawKpiRow(cards: { label: string; value: string; sub: string }[]): void {
    const gap = 8;
    const cardW = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
    const cardH = 44;
    this.ensureSpace(cardH + 10);

    cards.forEach((card, i) => {
      const x = MARGIN_X + i * (cardW + gap);
      this.rect(x, this.cursorY, cardW, cardH, {
        fill: [255, 255, 255],
        stroke: [203, 213, 225],
        lineWidth: 0.75,
      });
      this.text(card.label, x + 7, this.cursorY - 12, {
        size: 7.2,
        bold: true,
        color: [100, 116, 139],
      });
      this.text(card.value, x + 7, this.cursorY - 26, {
        size: 12,
        bold: true,
        color: [15, 23, 42],
      });
      this.text(wrapLines(card.sub, cardW - 14, 6.8)[0] || '', x + 7, this.cursorY - 37, {
        size: 6.8,
        color: [100, 116, 139],
      });
    });

    this.cursorY -= cardH + 12;
  }

  public drawTable(
    columns: PdfColumn[],
    rows: string[][],
    emptyMessage: string,
    fontSize = 7.6
  ): void {
    if (rows.length === 0) {
      this.ensureSpace(26);
      this.rect(MARGIN_X, this.cursorY, CONTENT_W, 22, {
        fill: [248, 250, 252],
        stroke: [226, 232, 240],
      });
      this.text(emptyMessage, MARGIN_X + 10, this.cursorY - 14, {
        size: 8,
        color: [100, 116, 139],
      });
      this.cursorY -= 30;
      return;
    }

    const headerH = 20;
    const lineH = fontSize + 2.6;
    const padX = 5;
    const padY = 5;

    const drawHeaderRow = () => {
      this.rect(MARGIN_X, this.cursorY, CONTENT_W, headerH, {
        fill: [241, 245, 249],
        stroke: [203, 213, 225],
        lineWidth: 0.7,
      });
      let colX = MARGIN_X;
      columns.forEach((col) => {
        this.text(col.header.toUpperCase(), colX + padX, this.cursorY - 13, {
          size: 7.0,
          bold: true,
          color: [51, 65, 85],
          align: col.align ?? 'left',
          boxWidth: col.width - padX * 2,
        });
        colX += col.width;
      });
      this.cursorY -= headerH;
    };

    this.ensureSpace(headerH + 22);
    drawHeaderRow();

    rows.forEach((row, rowIndex) => {
      const wrappedCells = columns.map((col, cIdx) =>
        wrapLines(row[cIdx] ?? '-', Math.max(16, col.width - padX * 2), fontSize, false)
      );
      const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
      const rowH = maxLines * lineH + padY * 2;

      if (this.cursorY - rowH < MARGIN_BOTTOM) {
        this.addPage();
        drawHeaderRow();
      }

      const bg: RgbColor = rowIndex % 2 === 1 ? [248, 250, 252] : [255, 255, 255];
      this.rect(MARGIN_X, this.cursorY, CONTENT_W, rowH, {
        fill: bg,
        stroke: [226, 232, 240],
        lineWidth: 0.5,
      });

      let colX = MARGIN_X;
      columns.forEach((col, cIdx) => {
        const cellLines = wrappedCells[cIdx];
        cellLines.forEach((ln, lIdx) => {
          const textY = this.cursorY - padY - fontSize - lIdx * lineH + 1.5;
          this.text(ln, colX + padX, textY, {
            size: fontSize,
            color: [30, 41, 59],
            align: col.align ?? 'left',
            boxWidth: col.width - padX * 2,
          });
        });
        colX += col.width;
      });

      this.cursorY -= rowH;
    });

    this.cursorY -= 10;
  }

  public drawSignatureBlock(params: {
    wakasekName: string;
    wakasekNip: string;
    teacherName: string;
    teacherNip: string;
    printedDate: string;
  }): void {
    this.ensureSpace(96);
    this.cursorY -= 6;

    const leftX = MARGIN_X + 18;
    const rightX = MARGIN_X + CONTENT_W - 210;

    this.text('Mengetahui,', leftX, this.cursorY, { size: 8.5, color: [51, 65, 85] });
    this.text(`Dicetak pada ${params.printedDate}`, rightX, this.cursorY, {
      size: 8.5,
      color: [51, 65, 85],
    });

    this.text('Wakasek Bidang Kurikulum', leftX, this.cursorY - 12, {
      size: 8.5,
      bold: true,
      color: [15, 23, 42],
    });
    this.text('Guru Pengampu', rightX, this.cursorY - 12, {
      size: 8.5,
      bold: true,
      color: [15, 23, 42],
    });

    this.line(leftX, this.cursorY - 56, leftX + 165, this.cursorY - 56, [148, 163, 184], 0.6);
    this.line(rightX, this.cursorY - 56, rightX + 165, this.cursorY - 56, [148, 163, 184], 0.6);

    this.text(params.wakasekName || 'Wakasek Kurikulum', leftX, this.cursorY - 68, {
      size: 8.5,
      bold: true,
      color: [15, 23, 42],
    });
    this.text(`NIP. ${params.wakasekNip || '-'}`, leftX, this.cursorY - 79, {
      size: 7.8,
      color: [100, 116, 139],
    });

    this.text(params.teacherName, rightX, this.cursorY - 68, {
      size: 8.5,
      bold: true,
      color: [15, 23, 42],
    });
    this.text(`NIP. ${params.teacherNip || '-'}`, rightX, this.cursorY - 79, {
      size: 7.8,
      color: [100, 116, 139],
    });

    this.cursorY -= 88;
  }

  public buildPdfBlob(footerLeft: string): Blob {
    const totalPages = this.pages.length;

    // Add page footers before serializing
    this.pages.forEach((cmds, idx) => {
      const y = 24;
      cmds.push(
        `q 0.50 w 0.886 0.910 0.941 RG ${MARGIN_X.toFixed(2)} ${(y + 10).toFixed(
          2
        )} m ${(MARGIN_X + CONTENT_W).toFixed(2)} ${(y + 10).toFixed(2)} l S Q`
      );
      cmds.push(
        `q 0.392 0.455 0.545 rg BT /F1 7.5 Tf ${MARGIN_X.toFixed(2)} ${y.toFixed(
          2
        )} Td (${escapePdfLiteral(footerLeft)}) Tj ET Q`
      );
      const pageLabel = `Halaman ${idx + 1} dari ${totalPages}`;
      const labelW = estimateTextWidth(pageLabel, 7.5, false);
      const rx = MARGIN_X + CONTENT_W - labelW;
      cmds.push(
        `q 0.392 0.455 0.545 rg BT /F1 7.5 Tf ${rx.toFixed(2)} ${y.toFixed(
          2
        )} Td (${escapePdfLiteral(pageLabel)}) Tj ET Q`
      );
    });

    // Objects:
    // 1 = Catalog
    // 2 = Pages
    // 3 = Helvetica
    // 4 = Helvetica-Bold
    // 5.. = pairs of (Page, Content)
    const pageObjIds: number[] = [];
    const objects: string[] = [];

    objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
    objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n';
    objects[4] = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n';

    let nextId = 5;
    this.pages.forEach((cmds) => {
      const pageId = nextId++;
      const contentId = nextId++;
      pageObjIds.push(pageId);

      const stream = cmds.join('\n') + '\n';
      objects[pageId] =
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(
          2
        )} ${PAGE_H.toFixed(
          2
        )}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`;
      objects[contentId] =
        `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`;
    });

    objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`;

    const encoder = new TextEncoder();
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [0];
    let byteLen = 0;

    const pushAscii = (text: string) => {
      const bytes = encoder.encode(text);
      chunks.push(bytes);
      byteLen += bytes.length;
    };

    pushAscii('%PDF-1.4\n%\x25\x25\n');

    for (let id = 1; id < objects.length; id++) {
      offsets[id] = byteLen;
      pushAscii(objects[id]);
    }

    const xrefStart = byteLen;
    pushAscii(`xref\n0 ${objects.length}\n`);
    pushAscii('0000000000 65535 f \n');
    for (let id = 1; id < objects.length; id++) {
      pushAscii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    }
    pushAscii(
      `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
    );

    const merged = new Uint8Array(byteLen);
    let pos = 0;
    for (const chunk of chunks) {
      merged.set(chunk, pos);
      pos += chunk.length;
    }

    return new Blob([merged.buffer], { type: 'application/pdf' });
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formatPrintedDate(): string {
  return new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function downloadTeacherJournalPdf(params: ExportTeacherJournalPdfParams): void {
  const {
    schoolName,
    academicYear,
    semester,
    wakasekName,
    wakasekNip,
    metrics,
    grades,
    sessions,
    agendas,
    guruWaliAssignment,
    guruWaliRecords,
    sections,
    subjectLabel,
  } = params;

  const { teacher } = metrics;
  const position = getTeacherPosition(teacher);
  const homeroomClass = isHomeroomTeacher(teacher) ? getTeacherHomeroomClass(teacher) : '';
  const printedDate = formatPrintedDate();

  const pdf = new PdfDocumentBuilder();
  pdf.drawHeaderBanner(
    'LAPORAN REKAPITULASI JURNAL GURU',
    schoolName || 'E-Arsip Kurikulum',
    `Semester ${semester} - Tahun Ajaran ${academicYear}${
      subjectLabel && subjectLabel !== 'Semua Mapel' ? ` - ${subjectLabel}` : ''
    }`,
    printedDate
  );

  const subjectSummary =
    teacher.subjects.length > 0
      ? teacher.subjects.map((s) => `${s.name} (${s.classes.join(', ')})`).join('; ')
      : '-';

  pdf.drawKeyValueBox([
    ['Nama Guru', teacher.name],
    ['NIP', teacher.nip || '-'],
    ['Jabatan', `${position}${homeroomClass ? ` (${homeroomClass})` : ''}`],
    ['Email', teacher.email],
    ['Periode', `Semester ${semester} ${academicYear}`],
    ['Mapel & Kelas', subjectSummary],
  ]);

  if (sections.summary) {
    pdf.drawSectionHeader(
      '1. Ringkasan Capaian Jurnal Guru',
      `Target ${metrics.targetMeetingsPerClass} pertemuan/kelas`
    );

    pdf.drawKpiRow([
      {
        label: 'TOTAL JURNAL',
        value: `${metrics.overallPercent}%`,
        sub: `${metrics.slotCount} kelas mapel`,
      },
      {
        label: 'DATA NILAI',
        value: `${metrics.gradesPercent}%`,
        sub: `T:${metrics.tugasFilled} UH:${metrics.uhFilled} PTS:${metrics.ptsFilled}`,
      },
      {
        label: 'ABSENSI SISWA',
        value: `${metrics.attendancePercent}%`,
        sub: `${metrics.attendanceSessionsCount}/${metrics.targetSessions} sesi`,
      },
      {
        label: 'AGENDA KBM',
        value: `${metrics.agendaPercent}%`,
        sub: `${metrics.completedAgendasCount}/${metrics.targetAgendas} agenda`,
      },
      {
        label: 'GURU WALI',
        value: `${metrics.guruWaliPercent}%`,
        sub: `${metrics.guruWaliMenteesCount} siswa, ${metrics.guruWaliLogsCount} log`,
      },
    ]);

    pdf.drawTable(
      [
        { header: 'Mata Pelajaran', width: 148 },
        { header: 'Kelas', width: 58, align: 'center' },
        { header: 'Nilai', width: 92, align: 'center' },
        { header: 'Absensi', width: 85, align: 'center' },
        { header: 'Agenda', width: 85, align: 'center' },
        { header: 'Total', width: CONTENT_W - 468, align: 'right' },
      ],
      metrics.slots.map((s) => [
        s.subjectName,
        s.className,
        `${s.gradesPercent}% (T:${s.tugasFilled} U:${s.uhFilled} P:${s.ptsFilled})`,
        `${s.attendancePercent}% (${s.attendanceSessionsCount}/${metrics.targetMeetingsPerClass})`,
        `${s.agendaPercent}% (${s.completedAgendasCount}/${metrics.targetMeetingsPerClass})`,
        `${s.overallPercent}%`,
      ]),
      'Belum ada slot mata pelajaran dan kelas yang ditugaskan.'
    );
  }

  if (sections.grades) {
    pdf.drawSectionHeader('2. Rekap Data Nilai Siswa', `${grades.length} data nilai`);
    pdf.drawTable(
      [
        { header: 'No', width: 24, align: 'center' },
        { header: 'Nama Siswa', width: 128 },
        { header: 'NIS', width: 54 },
        { header: 'Mapel & Kelas', width: 112 },
        { header: 'Tugas', width: 34, align: 'center' },
        { header: 'UH', width: 34, align: 'center' },
        { header: 'PTS', width: 34, align: 'center' },
        { header: 'PAS', width: 34, align: 'center' },
        { header: 'Akhir', width: 35, align: 'center' },
        { header: 'Ket', width: CONTENT_W - 489, align: 'center' },
      ],
      grades.map((g, i) => [
        String(i + 1),
        g.studentName,
        g.nis || '-',
        `${g.subjectName} (${g.className})`,
        String(g.dailyScore),
        String(g.formativeScore),
        String(g.midtermScore),
        String(g.finalScore),
        String(g.finalGrade),
        g.finalGrade >= (g.kkm || 75) ? 'Tuntas' : 'Remidi',
      ]),
      'Belum ada data nilai siswa yang diinput pada periode ini.'
    );
  }

  if (sections.attendance) {
    pdf.drawSectionHeader('3. Rekap Absensi Siswa', `${sessions.length} sesi pertemuan`);
    pdf.drawTable(
      [
        { header: 'Tgl', width: 58 },
        { header: 'Ke', width: 26, align: 'center' },
        { header: 'Mapel & Kelas', width: 115 },
        { header: 'Materi / Topik', width: 158 },
        { header: 'H', width: 24, align: 'center' },
        { header: 'S', width: 24, align: 'center' },
        { header: 'I', width: 24, align: 'center' },
        { header: 'A', width: 24, align: 'center' },
        { header: 'T', width: 24, align: 'center' },
        { header: 'Hadir%', width: CONTENT_W - 477, align: 'right' },
      ],
      sessions.map((s) => {
        const pct =
          s.totalStudents > 0
            ? Math.round(((s.presentCount + s.lateCount) / s.totalStudents) * 100)
            : 0;
        return [
          s.date,
          String(s.meetingNumber),
          `${s.subjectName} (${s.className})`,
          s.topic || '-',
          String(s.presentCount),
          String(s.sickCount),
          String(s.permitCount),
          String(s.alphaCount),
          String(s.lateCount),
          `${pct}%`,
        ];
      }),
      'Belum ada catatan sesi absensi siswa pada periode ini.'
    );
  }

  if (sections.agenda) {
    pdf.drawSectionHeader('4. Rekap Agenda Mengajar', `${agendas.length} catatan agenda`);
    pdf.drawTable(
      [
        { header: 'Tgl', width: 58 },
        { header: 'Ke', width: 26, align: 'center' },
        { header: 'Mapel & Kelas', width: 115 },
        { header: 'Materi Pokok & Tujuan', width: 175 },
        { header: 'Metode', width: 72 },
        { header: 'Status', width: CONTENT_W - 446, align: 'center' },
      ],
      agendas.map((a) => [
        a.date,
        String(a.meetingNumber),
        `${a.subjectName} (${a.className})`,
        a.learningObjective ? `${a.topic} - Tujuan: ${a.learningObjective}` : a.topic,
        a.learningMethod || '-',
        a.status,
      ]),
      'Belum ada catatan agenda mengajar pada periode ini.'
    );
  }

  if (sections.guruWali) {
    pdf.drawSectionHeader(
      '5. Rekap Pendampingan Guru Wali',
      `${metrics.guruWaliMenteesCount} siswa dampingan - ${guruWaliRecords.length} catatan`
    );

    if (guruWaliAssignment?.notes) {
      pdf.ensureSpace(24);
      pdf.text(`Fokus Semester: ${guruWaliAssignment.notes}`, MARGIN_X, pdf.getY(), {
        size: 8.2,
        color: [51, 65, 85],
      });
      pdf.moveY(14);
    }

    pdf.drawTable(
      [
        { header: 'Tgl', width: 58 },
        { header: 'Siswa & Kelas', width: 112 },
        { header: 'Aspek', width: 82 },
        { header: 'Catatan & Tindak Lanjut', width: 185 },
        { header: 'Status', width: CONTENT_W - 437, align: 'center' },
      ],
      guruWaliRecords.map((r) => [
        r.date,
        `${r.studentName} (${r.className})`,
        r.aspect,
        r.followUp ? `${r.topic} | TL: ${r.followUp}` : r.topic,
        r.parentContacted ? `${r.progressStatus} (Ortu)` : r.progressStatus,
      ]),
      'Belum ada catatan pendampingan Guru Wali pada periode ini.'
    );
  }

  pdf.drawSignatureBlock({
    wakasekName,
    wakasekNip,
    teacherName: teacher.name,
    teacherNip: teacher.nip,
    printedDate,
  });

  const safeTeacherName = teacher.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const safeYear = academicYear.replace(/\//g, '-');
  const blob = pdf.buildPdfBlob(`E-Arsip Kurikulum - ${schoolName}`);
  triggerBlobDownload(blob, `Rekap_Jurnal_${safeTeacherName}_Sem_${semester}_${safeYear}.pdf`);
}

export function downloadAllTeachersJournalPdf(params: ExportAllTeachersJournalPdfParams): void {
  const {
    schoolName,
    academicYear,
    semester,
    wakasekName,
    wakasekNip,
    teacherMetrics,
    targetMeetings,
  } = params;

  const printedDate = formatPrintedDate();
  const pdf = new PdfDocumentBuilder();

  pdf.drawHeaderBanner(
    'REKAPITULASI PEMANTAUAN JURNAL GURU',
    schoolName || 'E-Arsip Kurikulum',
    `Semester ${semester} - Tahun Ajaran ${academicYear} - Target ${targetMeetings} Pertemuan/Kelas`,
    printedDate
  );

  const active = teacherMetrics.filter((m) => m.slotCount > 0);
  const avgOverall = active.length
    ? Math.round(active.reduce((a, b) => a + b.overallPercent, 0) / active.length)
    : 0;
  const avgGrades = active.length
    ? Math.round(active.reduce((a, b) => a + b.gradesPercent, 0) / active.length)
    : 0;
  const avgAttendance = active.length
    ? Math.round(active.reduce((a, b) => a + b.attendancePercent, 0) / active.length)
    : 0;
  const avgAgenda = active.length
    ? Math.round(active.reduce((a, b) => a + b.agendaPercent, 0) / active.length)
    : 0;
  const optimalCount = active.filter((m) => m.overallPercent >= 80).length;

  pdf.drawKpiRow([
    { label: 'RATA-RATA JURNAL', value: `${avgOverall}%`, sub: `${optimalCount}/${teacherMetrics.length} guru optimal` },
    { label: 'RATA-RATA NILAI', value: `${avgGrades}%`, sub: 'Tugas, UH, PTS' },
    { label: 'RATA-RATA ABSENSI', value: `${avgAttendance}%`, sub: `Target ${targetMeetings} sesi` },
    { label: 'RATA-RATA AGENDA', value: `${avgAgenda}%`, sub: 'KBM tercatat' },
  ]);

  pdf.drawSectionHeader(
    'Daftar Capaian Jurnal Guru per Pengampu',
    `Total ${teacherMetrics.length} guru`
  );

  pdf.drawTable(
    [
      { header: 'No', width: 24, align: 'center' },
      { header: 'Nama Guru & NIP', width: 138 },
      { header: 'Mapel Diampu', width: 112 },
      { header: 'Nilai', width: 48, align: 'center' },
      { header: 'Absensi', width: 54, align: 'center' },
      { header: 'Agenda', width: 54, align: 'center' },
      { header: 'Guru Wali', width: 50, align: 'center' },
      { header: 'Total', width: CONTENT_W - 480, align: 'right' },
    ],
    teacherMetrics.map((m, idx) => [
      String(idx + 1),
      `${m.teacher.name} (NIP: ${m.teacher.nip || '-'})`,
      m.teacher.subjects.map((s) => `${s.name} [${s.classes.join(',')}]`).join('; ') || '-',
      `${m.gradesPercent}%`,
      `${m.attendancePercent}%`,
      `${m.agendaPercent}%`,
      `${m.guruWaliPercent}%`,
      `${m.overallPercent}%`,
    ]),
    'Belum ada data guru untuk periode ini.'
  );

  pdf.ensureSpace(92);
  const sigX = MARGIN_X + CONTENT_W - 210;
  pdf.moveY(6);
  pdf.text(`Dicetak pada ${printedDate}`, sigX, pdf.getY(), { size: 8.5, color: [51, 65, 85] });
  pdf.text('Mengetahui, Wakasek Bidang Kurikulum', sigX, pdf.getY() - 12, {
    size: 8.5,
    bold: true,
    color: [15, 23, 42],
  });
  pdf.line(sigX, pdf.getY() - 56, sigX + 175, pdf.getY() - 56, [148, 163, 184], 0.6);
  pdf.text(wakasekName || 'Wakasek Kurikulum', sigX, pdf.getY() - 68, {
    size: 8.5,
    bold: true,
    color: [15, 23, 42],
  });
  pdf.text(`NIP. ${wakasekNip || '-'}`, sigX, pdf.getY() - 79, {
    size: 7.8,
    color: [100, 116, 139],
  });

  const safeYear = academicYear.replace(/\//g, '-');
  const blob = pdf.buildPdfBlob(`E-Arsip Kurikulum - ${schoolName}`);
  triggerBlobDownload(blob, `Rekap_Jurnal_Semua_Guru_Sem_${semester}_${safeYear}.pdf`);
}
