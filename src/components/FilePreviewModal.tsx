import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { Submission, SubmissionFile, normalizeExternalUrl } from '../types';
import { fetchSubmissionFileBlobFromFirestore } from '../services/firestoreService';
import {
  X,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  AlertCircle,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  FileSpreadsheet,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface FilePreviewModalProps {
  file: SubmissionFile;
  submission?: Submission;
  checklistTitle?: string;
  localDataUrl?: string;
  onClose: () => void;
}

interface ParsedSheet {
  name: string;
  rows: string[][];
  truncated: boolean;
}

type PreviewPayload =
  | { kind: 'pdf'; bytes: Uint8Array }
  | { kind: 'docx'; nodes: React.ReactNode[] }
  | { kind: 'xlsx'; sheets: ParsedSheet[] }
  | { kind: 'image'; blobUrl: string }
  | { kind: 'text'; text: string }
  | { kind: 'external'; embedUrl: string; viewUrl: string }
  | { kind: 'unsupported'; reason: string };

function isDemoSampleUrl(rawUrl?: string): boolean {
  const url = (rawUrl || '').trim();
  if (!url) return false;
  return (
    /drive\.google\.com\/file\/d\/example\d+\/view/i.test(url) ||
    /drive\.google\.com\/(drive\/folders|file\/d)\/sample/i.test(url)
  );
}

function getGoogleDriveUrls(rawUrl: string): { embedUrl: string; viewUrl: string } | null {
  const fileMatch = rawUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch) {
    return {
      embedUrl: `https://drive.google.com/file/d/${fileMatch[1]}/preview`,
      viewUrl: `https://drive.google.com/file/d/${fileMatch[1]}/view`,
    };
  }
  const idMatch = rawUrl.match(/drive\.google\.com\/(?:open|uc)\?[^#]*id=([a-zA-Z0-9_-]+)/i);
  if (idMatch) {
    return {
      embedUrl: `https://drive.google.com/file/d/${idMatch[1]}/preview`,
      viewUrl: `https://drive.google.com/file/d/${idMatch[1]}/view`,
    };
  }
  const docsMatch = rawUrl.match(
    /docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/i
  );
  if (docsMatch) {
    return {
      embedUrl: `https://docs.google.com/${docsMatch[1]}/d/${docsMatch[2]}/preview`,
      viewUrl: `https://docs.google.com/${docsMatch[1]}/d/${docsMatch[2]}/view`,
    };
  }
  return null;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function createSamplePdfBlob(
  file: SubmissionFile,
  submission?: Submission,
  checklistTitle?: string
): Blob {
  const lines = [
    'E-ARSIP KURIKULUM - PRATINJAU DOKUMEN',
    `Nama Berkas : ${file.fileName}`,
    `Item        : ${checklistTitle || 'Dokumen Administrasi Pembelajaran'}`,
    `Guru        : ${submission?.teacherName || '-'}`,
    `Mapel/Kelas : ${submission?.subjectName || '-'}`,
    `Periode     : ${submission?.academicYear || ''} ${submission?.semester || ''}`.trim(),
    `Diunggah    : ${file.uploadedAt || submission?.uploadedAt || '-'}`,
    `Catatan     : ${submission?.notes || '-'}`,
    '',
    'Berkas ini merupakan dokumen contoh bawaan sistem E-Arsip Kurikulum.',
    'Anda dapat menggantinya kapan saja melalui tombol Upload Ulang.',
  ];

  const textOps = lines
    .map((line, idx) => {
      const y = 740 - idx * 24;
      const fontSize = idx === 0 ? 14 : 11;
      return `BT /F1 ${fontSize} Tf 50 ${y} Td (${escapePdfText(line)}) Tj ET`;
    })
    .join('\n');

  const contentStream = `${textOps}\n`;
  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n'
  );
  objects.push(
    `4 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
  );
  objects.push(
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);/i);
  const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function domNodeToReact(node: ChildNode, keyPrefix: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const children = Array.from(el.childNodes).map((child, idx) =>
    domNodeToReact(child, `${keyPrefix}-${idx}`)
  );

  switch (tag) {
    case 'h1':
      return (
        <h1 key={keyPrefix} className="text-xl font-bold text-slate-900 mt-4 mb-2">
          {children}
        </h1>
      );
    case 'h2':
      return (
        <h2 key={keyPrefix} className="text-lg font-bold text-slate-900 mt-3.5 mb-2">
          {children}
        </h2>
      );
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return (
        <h3 key={keyPrefix} className="text-base font-bold text-slate-800 mt-3 mb-1.5">
          {children}
        </h3>
      );
    case 'p':
      return (
        <p key={keyPrefix} className="text-sm text-slate-700 leading-relaxed mb-2.5">
          {children}
        </p>
      );
    case 'strong':
    case 'b':
      return (
        <strong key={keyPrefix} className="font-bold text-slate-900">
          {children}
        </strong>
      );
    case 'em':
    case 'i':
      return (
        <em key={keyPrefix} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <span key={keyPrefix} className="underline">
          {children}
        </span>
      );
    case 'ul':
      return (
        <ul key={keyPrefix} className="list-disc pl-6 space-y-1 mb-3 text-sm text-slate-700">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={keyPrefix} className="list-decimal pl-6 space-y-1 mb-3 text-sm text-slate-700">
          {children}
        </ol>
      );
    case 'li':
      return <li key={keyPrefix}>{children}</li>;
    case 'blockquote':
      return (
        <blockquote
          key={keyPrefix}
          className="border-l-4 border-emerald-500 pl-4 italic text-slate-600 my-3"
        >
          {children}
        </blockquote>
      );
    case 'table':
      return (
        <div key={keyPrefix} className="overflow-x-auto my-3 border border-slate-200 rounded-lg">
          <table className="w-full text-xs border-collapse">{children}</table>
        </div>
      );
    case 'thead':
      return (
        <thead key={keyPrefix} className="bg-slate-100 font-bold text-slate-800">
          {children}
        </thead>
      );
    case 'tbody':
      return (
        <tbody key={keyPrefix} className="divide-y divide-slate-200">
          {children}
        </tbody>
      );
    case 'tr':
      return <tr key={keyPrefix}>{children}</tr>;
    case 'th':
      return (
        <th key={keyPrefix} className="border border-slate-200 px-3 py-2 text-left font-bold">
          {children}
        </th>
      );
    case 'td':
      return (
        <td key={keyPrefix} className="border border-slate-200 px-3 py-2 align-top">
          {children}
        </td>
      );
    case 'br':
      return <br key={keyPrefix} />;
    case 'a': {
      const href = el.getAttribute('href') || '';
      const safeHref = /^https?:\/\//i.test(href) ? href : '#';
      return (
        <a
          key={keyPrefix}
          href={safeHref}
          target="_blank"
          rel="noreferrer"
          className="text-emerald-600 underline hover:text-emerald-500"
        >
          {children}
        </a>
      );
    }
    default:
      return <React.Fragment key={keyPrefix}>{children}</React.Fragment>;
  }
}

function parseDocxHtmlToReactNodes(html: string): React.ReactNode[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  return Array.from(doc.body.childNodes).map((child, idx) =>
    domNodeToReact(child, `docx-${idx}`)
  );
}

const PdfCanvasViewer: React.FC<{ bytes: Uint8Array }> = ({ bytes }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [rendering, setRendering] = useState(true);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderAllPages = async () => {
      setRendering(true);
      setPdfError('');
      try {
        loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setNumPages(pdfDoc.numPages);
        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = '';

        const maxPages = Math.min(pdfDoc.numPages, 40);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const viewport = page.getViewport({ scale });
          const wrapper = document.createElement('div');
          wrapper.className =
            'bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mx-auto mb-4';
          wrapper.style.width = `${Math.floor(viewport.width)}px`;
          wrapper.style.maxWidth = '100%';

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          canvas.style.display = 'block';

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          }

          const footer = document.createElement('div');
          footer.className =
            'px-3 py-1 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-400 text-center font-medium';
          footer.textContent = `Halaman ${pageNum} dari ${pdfDoc.numPages}`;

          wrapper.appendChild(canvas);
          wrapper.appendChild(footer);
          container.appendChild(wrapper);
        }
      } catch {
        if (!cancelled) {
          setPdfError('Gagal merender halaman PDF secara langsung.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    void renderAllPages();

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [bytes, scale]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between bg-white px-4 py-2 rounded-xl border border-slate-200 text-xs">
        <span className="font-semibold text-slate-700">
          {numPages > 0 ? `Menampilkan ${numPages} Halaman PDF` : 'Menyiapkan halaman PDF...'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.2).toFixed(2))))}
            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
            title="Perkecil"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-slate-600 px-1.5">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.2, Number((s + 0.2).toFixed(2))))}
            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
            title="Perbesar"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {rendering && (
        <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-600">
          <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
          <span>Merender dokumen PDF...</span>
        </div>
      )}

      {pdfError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 text-center">
          {pdfError}
        </div>
      )}

      <div ref={containerRef} className="overflow-x-auto pb-2" />
    </div>
  );
};

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  submission,
  checklistTitle,
  localDataUrl,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [payload, setPayload] = useState<PreviewPayload | null>(null);
  const [downloadBlobUrl, setDownloadBlobUrl] = useState<string | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);

  const normalizedExternalUrl = normalizeExternalUrl(file.fileUrl);
  const isDemoLink = !localDataUrl && !file.storageDocId && isDemoSampleUrl(normalizedExternalUrl);
  const hasRealExternalUrl = Boolean(normalizedExternalUrl) && !isDemoLink;

  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];

    const decodeBlobForInlinePreview = async (blob: Blob, fileName: string, mimeType: string) => {
      const lowerName = fileName.toLowerCase();
      const effectiveMime = (mimeType || blob.type || '').toLowerCase();
      const buffer = await blob.arrayBuffer();
      if (!active) return;

      const dlUrl = URL.createObjectURL(blob);
      createdUrls.push(dlUrl);
      setDownloadBlobUrl(dlUrl);

      if (effectiveMime.includes('pdf') || lowerName.endsWith('.pdf')) {
        setPayload({ kind: 'pdf', bytes: new Uint8Array(buffer) });
        return;
      }

      if (
        effectiveMime.startsWith('image/') ||
        /\.(png|jpg|jpeg|webp|gif|bmp)$/i.test(lowerName)
      ) {
        setPayload({ kind: 'image', blobUrl: dlUrl });
        return;
      }

      if (
        effectiveMime.includes('wordprocessingml') ||
        lowerName.endsWith('.docx')
      ) {
        try {
          const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
          if (!active) return;
          const nodes = parseDocxHtmlToReactNodes(result.value || '');
          setPayload({
            kind: 'docx',
            nodes:
              nodes.length > 0
                ? nodes
                : [<p key="empty" className="text-sm text-slate-500">Dokumen Word kosong.</p>],
          });
        } catch {
          if (active) {
            setPayload({
              kind: 'unsupported',
              reason: 'File Word (.docx) ini tidak dapat dirender langsung karena struktur khusus.',
            });
          }
        }
        return;
      }

      if (
        effectiveMime.includes('spreadsheetml') ||
        effectiveMime.includes('ms-excel') ||
        /\.(xlsx|xls|csv)$/i.test(lowerName)
      ) {
        try {
          const workbook = XLSX.read(buffer, { type: 'array' });
          const sheets: ParsedSheet[] = workbook.SheetNames.map((name) => {
            const sheet = workbook.Sheets[name];
            const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
              header: 1,
              defval: '',
            });
            const maxRows = 400;
            const maxCols = 30;
            const sliced = rawRows.slice(0, maxRows).map((row) =>
              (Array.isArray(row) ? row : []).slice(0, maxCols).map((cell) => String(cell ?? ''))
            );
            return {
              name,
              rows: sliced,
              truncated: rawRows.length > maxRows,
            };
          });
          setActiveSheetIdx(0);
          setPayload({ kind: 'xlsx', sheets });
        } catch {
          if (active) {
            setPayload({
              kind: 'unsupported',
              reason: 'File spreadsheet ini tidak dapat dibaca pratinjaunya.',
            });
          }
        }
        return;
      }

      if (
        effectiveMime.startsWith('text/') ||
        /\.(txt|md|json|log)$/i.test(lowerName)
      ) {
        const text = await blob.text();
        if (active) setPayload({ kind: 'text', text });
        return;
      }

      setPayload({
        kind: 'unsupported',
        reason: `Pratinjau langsung belum tersedia untuk format "${fileName.split('.').pop()?.toUpperCase() || file.fileType.toUpperCase()}".`,
      });
    };

    const loadPreview = async () => {
      setErrorMsg('');
      setPayload(null);
      setDownloadBlobUrl(null);

      // Case 1: In-memory local file selected in UploadModal before saving
      if (localDataUrl) {
        setLoading(true);
        try {
          const blob = dataUrlToBlob(localDataUrl);
          await decodeBlobForInlinePreview(blob, file.fileName, blob.type || file.mimeType || '');
        } catch {
          if (active) setErrorMsg('Gagal membuka pratinjau berkas lokal.');
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      // Case 2: Stored binary file in Firestore submissionFiles
      if (file.storageDocId) {
        setLoading(true);
        try {
          const result = await fetchSubmissionFileBlobFromFirestore(file.storageDocId);
          if (!active) return;
          if (!result) {
            setErrorMsg('Berkas tidak ditemukan di penyimpanan database.');
            return;
          }
          await decodeBlobForInlinePreview(
            result.blob,
            result.fileName || file.fileName,
            result.mimeType || file.mimeType || ''
          );
        } catch {
          if (active) {
            setErrorMsg('Gagal memuat berkas dari server. Periksa koneksi internet Anda.');
          }
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      // Case 3: Demo/sample link or legacy entry without URL -> generate clean inline PDF preview
      if (!hasRealExternalUrl) {
        setLoading(true);
        try {
          const pdfBlob = createSamplePdfBlob(file, submission, checklistTitle);
          await decodeBlobForInlinePreview(pdfBlob, `${file.fileName}.pdf`, 'application/pdf');
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      // Case 4: Real Google Drive or external URL -> embed directly without forcing download
      const driveUrls = getGoogleDriveUrls(normalizedExternalUrl);
      setPayload({
        kind: 'external',
        embedUrl: driveUrls?.embedUrl || normalizedExternalUrl,
        viewUrl: driveUrls?.viewUrl || normalizedExternalUrl,
      });
    };

    void loadPreview();

    return () => {
      active = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [
    file,
    submission,
    checklistTitle,
    localDataUrl,
    hasRealExternalUrl,
    normalizedExternalUrl,
    reloadTick,
  ]);

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center justify-center font-bold uppercase text-xs shrink-0">
              {file.fileType || 'file'}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">{file.fileName}</h3>
              <p className="text-xs text-slate-400 truncate">
                {checklistTitle ? `${checklistTitle} • ` : ''}
                {file.fileSize || 'Dokumen'} {file.uploadedAt ? `• ${file.uploadedAt}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {payload?.kind === 'external' && (
              <a
                href={payload.viewUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <span>Buka di Tab Baru</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {downloadBlobUrl && (
              <a
                href={downloadBlobUrl}
                download={file.fileName}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-700 transition"
                title="Simpan salinan berkas ke perangkat"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Salinan</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="p-4 sm:p-6 bg-slate-100 flex-1 overflow-y-auto flex flex-col gap-3">
          {loading ? (
            <div className="h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-600">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-sm font-medium">Membuka berkas untuk ditampilkan...</p>
            </div>
          ) : errorMsg ? (
            <div className="h-[50vh] flex flex-col items-center justify-center gap-3 text-center px-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Coba Muat Ulang</span>
              </button>
            </div>
          ) : payload?.kind === 'pdf' ? (
            <PdfCanvasViewer bytes={payload.bytes} />
          ) : payload?.kind === 'docx' ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-10 max-w-3xl w-full mx-auto">
              {payload.nodes}
            </div>
          ) : payload?.kind === 'xlsx' ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              {payload.sheets.length > 1 && (
                <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 border-b border-slate-200 overflow-x-auto">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0 mr-1" />
                  {payload.sheets.map((sheet, idx) => (
                    <button
                      key={sheet.name}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition shrink-0 ${
                        activeSheetIdx === idx
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {sheet.name}
                    </button>
                  ))}
                </div>
              )}

              {(() => {
                const currentSheet = payload.sheets[activeSheetIdx] || payload.sheets[0];
                if (!currentSheet || currentSheet.rows.length === 0) {
                  return (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Lembar kerja ini kosong.
                    </div>
                  );
                }
                const maxCols = Math.max(1, ...currentSheet.rows.map((r) => r.length));
                return (
                  <div className="overflow-auto max-h-[64vh]">
                    <table className="w-full text-xs border-collapse">
                      <tbody>
                        {currentSheet.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={rIdx === 0 ? 'bg-slate-100 font-bold text-slate-900' : 'hover:bg-slate-50'}
                          >
                            <td className="border border-slate-200 bg-slate-50 text-slate-400 px-2 py-1.5 text-center w-10 font-mono">
                              {rIdx + 1}
                            </td>
                            {Array.from({ length: maxCols }).map((_, cIdx) => (
                              <td
                                key={cIdx}
                                className="border border-slate-200 px-3 py-1.5 text-slate-800 whitespace-nowrap"
                              >
                                {row[cIdx] ?? ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {currentSheet.truncated && (
                      <div className="p-2.5 bg-amber-50 border-t border-amber-200 text-[11px] text-amber-800 text-center">
                        Menampilkan 400 baris pertama untuk pratinjau cepat.
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : payload?.kind === 'image' ? (
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-center min-h-[50vh]">
              <img
                src={payload.blobUrl}
                alt={file.fileName}
                className="max-h-[64vh] max-w-full object-contain rounded-lg"
              />
            </div>
          ) : payload?.kind === 'text' ? (
            <div className="bg-white rounded-xl border border-slate-200 p-5 max-h-[65vh] overflow-auto">
              <pre className="text-xs text-slate-800 whitespace-pre-wrap font-mono">
                {payload.text}
              </pre>
            </div>
          ) : payload?.kind === 'external' ? (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-900">
                <span>
                  Menampilkan pratinjau tautan. Jika layanan eksternal membatasi pratinjau tertanam, gunakan tombol <strong>Buka di Tab Baru</strong>.
                </span>
                <a
                  href={payload.viewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-blue-700 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <span>Buka Tautan</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <iframe
                src={payload.embedUrl}
                title={file.fileName}
                className="w-full h-[62vh] rounded-xl border border-slate-200 bg-white shadow-sm"
                allow="autoplay"
              />
            </>
          ) : payload?.kind === 'unsupported' ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 my-auto">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center mx-auto">
                <FileText className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-slate-900 text-base">{file.fileName}</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">{payload.reason}</p>
              </div>
              {downloadBlobUrl && (
                <a
                  href={downloadBlobUrl}
                  download={file.fileName}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-sm transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Berkas</span>
                </a>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
