import { type DocumentBlock } from '../types/blocks';

/**
 * Generates a Microsoft Word (.docx) compatible document Blob
 * formatted with Office Open XML / HTML schemas.
 * Fully compatible with Microsoft Word, Apple Pages, LibreOffice, and Google Docs.
 */
export function generateDocxBlob(
  blocks: DocumentBlock[],
  title: string,
  category: string
): Blob {
  const sanitizedTitle = title || 'Document';
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const renderBlocksHtml = (): string => {
    return blocks
      .map((block) => {
        switch (block.type) {
          case 'heading': {
            const level = block.meta?.level || 2;
            const text = escapeHtml(block.content.trim());
            if (level === 1) {
              return `<h1 style="font-size: 20pt; color: #111827; margin-top: 24pt; margin-bottom: 6pt; font-weight: bold; border-bottom: 1.5pt solid #e5e7eb; padding-bottom: 4pt;">${text}</h1>`;
            }
            if (level === 2) {
              return `<h2 style="font-size: 15pt; color: #1f2937; margin-top: 18pt; margin-bottom: 4pt; font-weight: bold;">${text}</h2>`;
            }
            return `<h3 style="font-size: 12pt; color: #374151; margin-top: 14pt; margin-bottom: 3pt; font-weight: bold;">${text}</h3>`;
          }

          case 'flowchart':
          case 'sequence': {
            const heading = block.title ? `<h3 style="font-size: 12pt; color: #4338ca; margin-bottom: 4pt;">${escapeHtml(block.title)}</h3>` : '';
            return `
              <div style="margin: 14pt 0; padding: 12pt; background-color: #f8fafc; border: 1pt solid #cbd5e1; border-radius: 6pt;">
                ${heading}
                <div style="font-size: 9pt; font-family: Consolas, 'Courier New', monospace; color: #0f172a; white-space: pre-wrap; line-height: 1.4;">${escapeHtml(block.content.trim())}</div>
              </div>
            `;
          }

          case 'directory_tree': {
            const heading = block.title ? `<h3 style="font-size: 12pt; color: #047857; margin-bottom: 4pt;">${escapeHtml(block.title)}</h3>` : '';
            return `
              <div style="margin: 14pt 0; padding: 12pt; background-color: #18181b; color: #f4f4f5; border-radius: 6pt;">
                ${heading}
                <pre style="margin: 0; font-size: 9.5pt; font-family: Consolas, 'Courier New', monospace; line-height: 1.4; color: #38bdf8;">${escapeHtml(block.content.trim())}</pre>
              </div>
            `;
          }

          case 'checklist': {
            const heading = block.title ? `<h3 style="font-size: 12pt; color: #b45309; margin-bottom: 6pt;">${escapeHtml(block.title)}</h3>` : '';
            const lines = block.content.split('\n').filter((l) => l.trim());
            const items = lines.map((line) => {
              const match = line.match(/^[-*+]\s+\[([ xX])\]\s*(.*)$/);
              const checked = match ? match[1].toLowerCase() === 'x' : false;
              const text = match ? match[2] : line.replace(/^[-*+]\s*/, '');
              const icon = checked ? '☑' : '☐';
              const textStyle = checked ? 'color: #6b7280; text-decoration: line-through;' : 'color: #111827;';
              return `
                <div style="margin: 4pt 0; font-size: 10.5pt; line-height: 1.4;">
                  <span style="font-size: 12pt; color: ${checked ? '#10b981' : '#9ca3af'}; margin-right: 6pt;">${icon}</span>
                  <span style="${textStyle}">${escapeHtml(text)}</span>
                </div>
              `;
            }).join('');

            return `<div style="margin: 12pt 0;">${heading}${items}</div>`;
          }

          case 'table': {
            const heading = block.title ? `<h3 style="font-size: 12pt; color: #0e7490; margin-bottom: 6pt;">${escapeHtml(block.title)}</h3>` : '';
            const lines = block.content.split('\n').filter((l) => l.trim().startsWith('|'));
            if (lines.length === 0) return '';

            const parseRow = (line: string) =>
              line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

            const headers = parseRow(lines[0]);
            const dataRows = lines.slice(1).filter((l) => !l.includes('---')).map(parseRow);

            const headerHtml = `
              <tr style="background-color: #f1f5f9;">
                ${headers.map((h) => `<th style="border: 1pt solid #cbd5e1; padding: 6pt 10pt; text-align: left; font-size: 10pt; font-weight: bold; color: #1e293b;">${escapeHtml(h)}</th>`).join('')}
              </tr>
            `;

            const rowsHtml = dataRows.map((row, rIdx) => {
              const bg = rIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
              return `
                <tr style="background-color: ${bg};">
                  ${headers.map((_, i) => `<td style="border: 1pt solid #cbd5e1; padding: 6pt 10pt; font-size: 10pt; color: #334155;">${escapeHtml(row[i] || '')}</td>`).join('')}
                </tr>
              `;
            }).join('');

            return `
              <div style="margin: 14pt 0;">
                ${heading}
                <table style="border-collapse: collapse; width: 100%; border: 1pt solid #cbd5e1; margin-top: 4pt;">
                  ${headerHtml}
                  ${rowsHtml}
                </table>
              </div>
            `;
          }

          case 'callout': {
            const tone = block.meta?.tone || 'info';
            const borderColor = tone === 'warning' ? '#f59e0b' : tone === 'tip' ? '#10b981' : '#3b82f6';
            const bgColor = tone === 'warning' ? '#fffbeb' : tone === 'tip' ? '#f0fdf4' : '#eff6ff';
            const label = tone === 'warning' ? 'Warning / Trade-off' : tone === 'tip' ? 'Engineering Tip' : 'Architecture Insight';

            return `
              <div style="margin: 14pt 0; padding: 10pt 14pt; background-color: ${bgColor}; border-left: 4pt solid ${borderColor}; border-radius: 4pt;">
                <div style="font-size: 9.5pt; font-weight: bold; color: ${borderColor}; text-transform: uppercase; margin-bottom: 4pt;">${label}</div>
                <div style="font-size: 10.5pt; color: #1f2937; line-height: 1.5;">${escapeHtml(block.content.trim())}</div>
              </div>
            `;
          }

          case 'masked_env': {
            const heading = block.title ? `<h3 style="font-size: 12pt; color: #374151; margin-bottom: 4pt;">${escapeHtml(block.title)}</h3>` : '';
            return `
              <div style="margin: 14pt 0; padding: 12pt; background-color: #18181b; color: #38bdf8; border-radius: 6pt; font-family: Consolas, monospace; font-size: 9.5pt;">
                ${heading}
                <pre style="margin: 0; line-height: 1.4;">${escapeHtml(block.content.trim())}</pre>
              </div>
            `;
          }

          case 'code_snippet': {
            const lang = (block.meta?.language || 'CODE').toUpperCase();
            const title = block.title ? `<span style="font-weight: bold; color: #0f172a; font-size: 11pt;">${escapeHtml(block.title)}</span>` : '';
            const file = block.meta?.filePath ? `${block.meta.filePath}${block.meta?.lineNumber ? ` : ${block.meta.lineNumber}` : ''}` : '';
            const desc = block.meta?.description ? `<div style="font-size: 9pt; font-style: italic; color: #64748b; margin-top: 2pt;">${escapeHtml(block.meta.description)}</div>` : '';

            return `
              <div style="margin: 14pt 0; border: 1pt solid #cbd5e1; border-radius: 6pt; overflow: hidden;">
                <div style="background-color: #f1f5f9; padding: 6pt 10pt; border-bottom: 1pt solid #cbd5e1;">
                  ${title}
                  <span style="font-size: 8.5pt; font-weight: bold; background-color: #e2e8f0; color: #334155; padding: 2pt 5pt; border-radius: 3pt; margin-left: 6pt;">${escapeHtml(lang)}</span>
                  ${file ? `<div style="font-size: 8.5pt; font-family: Consolas, monospace; color: #475569; margin-top: 2pt;">${escapeHtml(file)}</div>` : ''}
                  ${desc}
                </div>
                <pre style="margin: 0; padding: 10pt; background-color: #0f172a; color: #f8fafc; font-family: Consolas, 'Courier New', monospace; font-size: 9pt; line-height: 1.4; overflow-x: auto;">${escapeHtml(block.content.trim())}</pre>
              </div>
            `;
          }

          case 'divider':
            return '<hr style="border: 0; border-top: 1pt solid #cbd5e1; margin: 14pt 0;" />';

          case 'image': {
            if (!block.content.trim()) return '';
            const caption = block.title
              ? `<div style="font-size: 9pt; color: #64748b; margin-top: 4pt;">${escapeHtml(block.title)}</div>`
              : '';
            return `
              <div style="margin: 14pt 0; text-align: center;">
                <img src="${escapeHtml(block.content.trim())}" alt="${escapeHtml(String(block.meta?.alt || ''))}" style="max-width: 100%; height: auto;" />
                ${caption}
              </div>
            `;
          }

          case 'text':
          default: {
            if (!block.content.trim()) return '';
            const paragraphs = block.content.split(/\n\n+/);
            return paragraphs
              .map(
                (p) =>
                  `<p style="font-size: 11pt; color: #374151; line-height: 1.6; margin-top: 6pt; margin-bottom: 8pt;">${escapeHtml(p.trim())}</p>`
              )
              .join('');
          }
        }
      })
      .join('\n');
  };

  const htmlContent = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>${escapeHtml(sanitizedTitle)}</title>
      <!--[if gte mso 9]>
      <xml>
        <w:WordDocument>
          <w:View>Print</w:View>
          <w:Zoom>100</w:Zoom>
          <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
      </xml>
      <![endif]-->
      <style>
        body {
          font-family: 'Segoe UI', Calibri, Arial, sans-serif;
          font-size: 11pt;
          line-height: 1.6;
          color: #1f2937;
          max-width: 800px;
          margin: 40px auto;
          padding: 0 20px;
        }
        h1, h2, h3, h4 { font-family: 'Segoe UI', Calibri, Arial, sans-serif; }
      </style>
    </head>
    <body>
      <div style="margin-bottom: 24pt; border-bottom: 2pt solid #4f46e5; padding-bottom: 12pt;">
        <div style="display: inline-block; padding: 2pt 8pt; font-size: 9pt; font-weight: bold; background-color: #e0e7ff; color: #4338ca; border-radius: 9999px; text-transform: uppercase; margin-bottom: 8pt;">
          ${escapeHtml(category)}
        </div>
        <h1 style="font-size: 26pt; font-weight: 800; color: #111827; margin: 6pt 0 4pt 0; line-height: 1.2;">
          ${escapeHtml(sanitizedTitle)}
        </h1>
        <div style="font-size: 9.5pt; color: #6b7280;">
          Exported from DevDoc Vault • ${dateStr}
        </div>
      </div>

      <div>
        ${renderBlocksHtml()}
      </div>
    </body>
    </html>
  `.trim();

  return new Blob(['\ufeff' + htmlContent], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document;charset=utf-8',
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

