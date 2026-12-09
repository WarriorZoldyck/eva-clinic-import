// Exportador nativo de Extrato Financeiro em Excel (.xlsx via OOXML + JSZip) e CSV (UTF-8 BOM).
// Inclui: Data, Tipo, Descrição, Categoria, Conta/Banco, Método (com cartão), Maquininha, Taxa (%) / (R$), Bruto, Líquido e Status.
import JSZip from 'jszip';

const CARD_METHODS = ['cartão de crédito', 'cartão de débito', 'credito', 'debito', 'crédito', 'débito'];

export function isCardMethod(method = '') {
  const m = String(method || '').toLowerCase();
  return CARD_METHODS.some((k) => m.includes(k));
}

function fmtDateBR(iso) {
  if (!iso) return '';
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/** Formata a coluna Método (ex.: "Cartão de Crédito · Visa Final 4821" ou "Pix"). */
export function formatPaymentMethod(tx) {
  const base = tx.method || 'Pix';
  const card = String(tx.cardName || tx.card || '').trim();
  if (card && isCardMethod(base)) {
    return `${base} · ${card}`;
  }
  return base;
}

/** Normaliza cada lançamento para a tabela da tela e para exportação XLSX/CSV. */
export function normalizeExportRows(transactions = []) {
  return transactions.map((tx) => {
    const amount = Number(tx.amount) || 0;
    const isReceiptCard = tx.type === 'receita' && isCardMethod(tx.method);
    const terminal = isReceiptCard && tx.terminal ? String(tx.terminal).trim() : '';
    const feePercent = isReceiptCard && Number(tx.feePercent) > 0 ? Number(tx.feePercent) : 0;
    const feeAmount =
      isReceiptCard && (Number(tx.feeAmount) > 0 || feePercent > 0)
        ? Number(tx.feeAmount) || Math.round(amount * (feePercent / 100) * 100) / 100
        : 0;
    const netAmount = tx.type === 'receita' ? Math.max(0, Math.round((amount - feeAmount) * 100) / 100) : amount;

    return {
      date: fmtDateBR(tx.date || tx.dueDate),
      type: tx.type === 'receita' ? 'Receita' : 'Despesa',
      description: tx.description || '',
      category: tx.category || 'Geral',
      account: tx.bankAccount || tx.account || 'Conta Principal',
      method: formatPaymentMethod(tx),
      terminal: terminal || '',
      feePercent,
      feeAmount,
      grossAmount: amount,
      netAmount,
      status: tx.status === 'pago' ? 'Quitado' : 'Pendente',
    };
  });
}

function xmlEscape(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx) {
  let s = '';
  let n = idx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const HEADERS = [
  { label: 'Data', width: 13 },
  { label: 'Tipo', width: 11 },
  { label: 'Descrição', width: 34 },
  { label: 'Categoria', width: 20 },
  { label: 'Conta / Banco', width: 20 },
  { label: 'Método (Pagamento / Recebimento)', width: 30 },
  { label: 'Maquininha', width: 16 },
  { label: 'Taxa (%)', width: 11 },
  { label: 'Taxa (R$)', width: 13 },
  { label: 'Valor Bruto (R$)', width: 16 },
  { label: 'Valor Líquido (R$)', width: 17 },
  { label: 'Status', width: 12 },
];

/**
 * Gera um arquivo .xlsx (OOXML Excel) válido como Blob/Uint8Array usando JSZip.
 */
export async function buildFinancialXlsxBuffer(transactions, meta = {}) {
  const rows = normalizeExportRows(transactions);
  const periodLabel =
    meta.dateFrom || meta.dateTo
      ? `Período: ${fmtDateBR(meta.dateFrom) || 'Início'} até ${fmtDateBR(meta.dateTo) || 'Hoje'}`
      : 'Período: Todos os lançamentos';
  const clinicTitle = meta.clinicName || 'Eva Clinic';

  const sheetRows = [];

  // Linha 1: Título
  sheetRows.push(
    `<row r="1" ht="24" customHeight="1"><c r="A1" t="inlineStr" s="3"><is><t>${xmlEscape(
      `${clinicTitle} — Extrato de Lançamentos (${periodLabel})`
    )}</t></is></c></row>`
  );

  // Linha 2: Cabeçalhos estilizados
  const headerCells = HEADERS.map(
    (h, cIdx) => `<c r="${colLetter(cIdx)}2" t="inlineStr" s="1"><is><t>${xmlEscape(h.label)}</t></is></c>`
  ).join('');
  sheetRows.push(`<row r="2" ht="22" customHeight="1">${headerCells}</row>`);

  // Linhas de dados
  let totalIncome = 0;
  let totalExpense = 0;
  let totalFees = 0;

  rows.forEach((r, i) => {
    const rowNum = i + 3;
    if (r.type === 'Receita') {
      totalIncome += r.grossAmount;
      totalFees += r.feeAmount;
    } else {
      totalExpense += r.grossAmount;
    }

    const strCell = (cIdx, text) =>
      `<c r="${colLetter(cIdx)}${rowNum}" t="inlineStr" s="0"><is><t>${xmlEscape(text)}</t></is></c>`;
    const moneyCell = (cIdx, value) =>
      `<c r="${colLetter(cIdx)}${rowNum}" t="n" s="2"><v>${Number(value || 0).toFixed(2)}</v></c>`;
    const pctCell = (cIdx, value) =>
      value > 0
        ? `<c r="${colLetter(cIdx)}${rowNum}" t="n" s="4"><v>${(Number(value) / 100).toFixed(4)}</v></c>`
        : strCell(cIdx, '—');

    const cells = [
      strCell(0, r.date),
      strCell(1, r.type),
      strCell(2, r.description),
      strCell(3, r.category),
      strCell(4, r.account),
      strCell(5, r.method),
      strCell(6, r.terminal || '—'),
      pctCell(7, r.feePercent),
      r.feeAmount > 0 ? moneyCell(8, r.feeAmount) : strCell(8, '—'),
      moneyCell(9, r.grossAmount),
      moneyCell(10, r.netAmount),
      strCell(11, r.status),
    ].join('');

    sheetRows.push(`<row r="${rowNum}">${cells}</row>`);
  });

  // Linha de resumo consolidado
  const sumRow = rows.length + 4;
  const netBalance = totalIncome - totalFees - totalExpense;
  sheetRows.push(
    `<row r="${sumRow}">` +
      `<c r="A${sumRow}" t="inlineStr" s="3"><is><t>RESUMO DO PERÍODO</t></is></c>` +
      `<c r="G${sumRow}" t="inlineStr" s="3"><is><t>Total Taxas:</t></is></c>` +
      `<c r="I${sumRow}" t="n" s="2"><v>${totalFees.toFixed(2)}</v></c>` +
      `<c r="J${sumRow}" t="inlineStr" s="3"><is><t>Saldo Líquido:</t></is></c>` +
      `<c r="K${sumRow}" t="n" s="2"><v>${netBalance.toFixed(2)}</v></c>` +
      `</row>`
  );

  const colsXml = HEADERS.map(
    (h, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${h.width}" customWidth="1"/>`
  ).join('');

  const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  <mergeCells count="1"><mergeCell ref="A1:L1"/></mergeCells>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="&quot;R$ &quot;#,##0.00"/>
    <numFmt numFmtId="165" formatCode="0.00%"/>
  </numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="12"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0D9488"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Lancamentos" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('xl/workbook.xml', workbookXml);
  zip.file('xl/_rels/workbook.xml.rels', workbookRels);
  zip.file('xl/styles.xml', stylesXml);
  zip.file('xl/worksheets/sheet1.xml', worksheetXml);

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadFinancialXlsx(transactions, meta = {}) {
  const bytes = await buildFinancialXlsxBuffer(transactions, meta);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const suffix = meta.dateFrom || meta.dateTo ? `_${meta.dateFrom || 'inicio'}_a_${meta.dateTo || 'hoje'}` : '';
  triggerDownload(blob, `extrato-lancamentos${suffix}.xlsx`);
}

export function downloadFinancialCsv(transactions, meta = {}) {
  const rows = normalizeExportRows(transactions);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    HEADERS.map((h) => esc(h.label)).join(';'),
    ...rows.map((r) =>
      [
        r.date,
        r.type,
        r.description,
        r.category,
        r.account,
        r.method,
        r.terminal || '—',
        r.feePercent > 0 ? `${r.feePercent.toFixed(2).replace('.', ',')}%` : '—',
        r.feeAmount > 0 ? r.feeAmount.toFixed(2).replace('.', ',') : '—',
        r.grossAmount.toFixed(2).replace('.', ','),
        r.netAmount.toFixed(2).replace('.', ','),
        r.status,
      ]
        .map(esc)
        .join(';')
    ),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const suffix = meta.dateFrom || meta.dateTo ? `_${meta.dateFrom || 'inicio'}_a_${meta.dateTo || 'hoje'}` : '';
  triggerDownload(blob, `extrato-lancamentos${suffix}.csv`);
}
