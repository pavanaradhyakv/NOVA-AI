import JSZip from 'jszip';

export interface ParsedDocumentResult {
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf' | 'document' | 'code';
  extractedText?: string;
  base64Data?: string;
  summaryNote: string;
}

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB safety cap

function stripXmlTags(xml: string): string {
  return xml
    .replace(/<w:p[^>]*>/g, '\n')
    .replace(/<a:p[^>]*>/g, '\n')
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function parseUploadedFile(
  name: string,
  mimeType: string,
  base64Payload: string
): Promise<ParsedDocumentResult> {
  const cleanName = name.replace(/[^\w.\- ()]/g, '_').slice(0, 120) || 'upload.bin';
  const buf = Buffer.from(base64Payload, 'base64');

  if (buf.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (buf.length > MAX_BYTES) {
    throw new Error('File exceeds the 8 MB limit. Please upload a smaller file.');
  }

  const lower = cleanName.toLowerCase();

  // Images -> native Gemini multimodal vision
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lower)) {
    const safeMime = mimeType.startsWith('image/') ? mimeType : 'image/png';
    return {
      name: cleanName,
      mimeType: safeMime,
      kind: 'image',
      base64Data: base64Payload,
      summaryNote: `Image ready for visual inspection (${Math.round(buf.length / 1024)} KB)`,
    };
  }

  // PDF -> native Gemini PDF document understanding
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return {
      name: cleanName,
      mimeType: 'application/pdf',
      kind: 'pdf',
      base64Data: base64Payload,
      summaryNote: `PDF ready for multimodal reading (${Math.round(buf.length / 1024)} KB)`,
    };
  }

  // DOCX -> extract word/document.xml safely via JSZip
  if (
    lower.endsWith('.docx') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const zip = await JSZip.loadAsync(buf);
    const docXml = await zip.file('word/document.xml')?.async('string');
    if (!docXml) {
      throw new Error('Could not find readable text inside this DOCX archive.');
    }
    const text = stripXmlTags(docXml).slice(0, 60000);
    return {
      name: cleanName,
      mimeType: 'text/plain',
      kind: 'document',
      extractedText: text,
      summaryNote: `Extracted ${text.split(/\s+/).filter(Boolean).length} words from DOCX`,
    };
  }

  // PPTX -> extract slide XMLs in slide order
  if (
    lower.endsWith('.pptx') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    const zip = await JSZip.loadAsync(buf);
    const slideFiles = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)/i)?.[1] || 0);
        return na - nb;
      });
    if (slideFiles.length === 0) {
      throw new Error('No slides found inside this PPTX file.');
    }
    const slideTexts: string[] = [];
    for (let i = 0; i < slideFiles.length; i++) {
      const xml = await zip.file(slideFiles[i])?.async('string');
      if (xml) {
        const cleaned = stripXmlTags(xml);
        if (cleaned) slideTexts.push(`--- Slide ${i + 1} ---\n${cleaned}`);
      }
    }
    const text = slideTexts.join('\n\n').slice(0, 60000);
    return {
      name: cleanName,
      mimeType: 'text/plain',
      kind: 'document',
      extractedText: text,
      summaryNote: `Extracted ${slideTexts.length} slides from PPTX`,
    };
  }

  // Text, CSV, JSON, Markdown, and all 19 engineering/coding source files
  const text = buf.toString('utf8').slice(0, 80000);
  const isCode = /\.(py|c|cpp|h|hpp|java|js|ts|tsx|jsx|kt|html|css|sql|m|ino|v|sv|vhd|vhdl|json|xml|yaml|yml)$/i.test(
    lower
  );
  return {
    name: cleanName,
    mimeType: mimeType || 'text/plain',
    kind: isCode ? 'code' : 'document',
    extractedText: text,
    summaryNote: `Loaded ${text.split('\n').length} lines (${Math.round(buf.length / 1024)} KB)`,
  };
}
