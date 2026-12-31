import { normalizeFinanceState } from '../data/seed';
import { AppLanguage, FinanceState } from '../types/debt';
import {
  getAssetCategoryLabel,
  getCategoryLabel,
  getExpenseCategoryLabel,
  getInstallmentMetrics,
  getInterestLabel,
  getReceivableMetrics,
  getTodayDateKey,
} from './debtMath';

interface HeadroomBackupEnvelope {
  app: 'Headroom';
  schemaVersion: number;
  exportedAt: string;
  data: FinanceState;
}

export interface ParsedBackupResult {
  state: FinanceState;
  exportedAt?: string;
  sourceSchemaVersion?: number;
  migratedFromLegacy?: boolean;
}

function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Sanitize CSV cell values against spreadsheet formula injection and RFC-4180 quoting.
 */
function escapeCsvCell(value: string | number | undefined | null): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportFinanceStateAsJson(state: FinanceState): string {
  const today = getTodayDateKey();
  const filename = `headroom-backup-${today}.json`;
  const payload: HeadroomBackupEnvelope = {
    app: 'Headroom',
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  triggerFileDownload(
    filename,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
  return filename;
}

export function exportDebtsAsCsv(state: FinanceState, lang: AppLanguage): string {
  const today = getTodayDateKey();
  const filename = `headroom-debts-${today}.csv`;
  const isEn = lang === 'en';

  const cardMap = new Map<string, string>();
  for (const card of state.creditCards) {
    cardMap.set(card.id, card.name);
  }
  const loanLineMap = new Map<string, string>();
  for (const line of state.loanLines ?? []) {
    loanLineMap.set(line.id, line.name);
  }

  const headers = isEn
    ? [
        'Name',
        'Category',
        'Monthly Payment (THB)',
        'Start Month',
        'Start Date',
        'Due Day',
        'Paid / Total Installments',
        'Remaining Balance (THB)',
        'Interest Type',
        'Annual Rate (%)',
        'Principal (THB)',
        'Card / Loan Line',
        'Note',
      ]
    : [
        'ชื่อรายการ',
        'หมวดหมู่',
        'ยอดจ่ายต่อเดือน (บาท)',
        'เดือนเริ่มต้น',
        'วันที่เริ่มต้น',
        'วันครบกำหนด',
        'งวดที่จ่ายแล้ว/ทั้งหมด',
        'ยอดคงเหลือ (บาท)',
        'รูปแบบดอกเบี้ย',
        'อัตราดอกเบี้ย (%/ปี)',
        'เงินต้น (บาท)',
        'บัตร / วงเงินสินเชื่อ',
        'หมายเหตุ',
      ];

  const rows: (string | number)[][] = [headers];

  for (const item of state.items) {
    const isInst = item.category === 'installment';
    const metrics = isInst ? getInstallmentMetrics(item) : null;
    const sourceLabel = item.cardId
      ? cardMap.get(item.cardId) ?? ''
      : item.loanLineId
      ? loanLineMap.get(item.loanLineId) ?? ''
      : '';
    rows.push([
      item.name,
      getCategoryLabel(item.category, lang),
      item.amount.toFixed(2),
      item.startMonth,
      item.startDate ?? '',
      item.dueDay ?? '',
      metrics ? `${metrics.paidCount}/${metrics.total}` : '-',
      (metrics ? metrics.remainingBalance : item.amount).toFixed(2),
      isInst ? getInterestLabel(item.interestType ?? 'zero', lang) : '-',
      isInst ? item.interestRate ?? 0 : '',
      isInst && item.principal !== undefined ? item.principal.toFixed(2) : '',
      sourceLabel,
      item.note ?? '',
    ]);
  }

  // UTF-8 BOM ensures Microsoft Excel & Apple Numbers decode Thai characters accurately
  const csvBody =
    '\uFEFF' + rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');

  triggerFileDownload(filename, csvBody, 'text/csv;charset=utf-8');
  return filename;
}

export function exportExpensesAsCsv(state: FinanceState, lang: AppLanguage): string {
  const today = getTodayDateKey();
  const filename = `headroom-expenses-${today}.csv`;
  const isEn = lang === 'en';

  const cardMap = new Map<string, string>();
  for (const card of state.creditCards) {
    cardMap.set(card.id, card.name);
  }

  const assetMap = new Map<string, string>();
  for (const asset of state.assets) {
    assetMap.set(asset.id, asset.name);
  }

  const headers = isEn
    ? ['Date', 'Title', 'Category', 'Amount (THB)', 'Payment Method', 'Note']
    : ['วันที่', 'รายการ', 'หมวดหมู่', 'จำนวนเงิน (บาท)', 'ช่องทางชำระ', 'หมายเหตุ'];

  const rows: (string | number)[][] = [headers];
  const sorted = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date));

  for (const exp of sorted) {
    const method = exp.cardId
      ? cardMap.get(exp.cardId) ?? ''
      : exp.assetId
      ? assetMap.get(exp.assetId) ?? (isEn ? 'Cash / Bank' : 'เงินสด / บัญชี')
      : isEn
      ? 'Cash / Bank'
      : 'เงินสด / บัญชี';
    rows.push([
      exp.date,
      exp.title,
      getExpenseCategoryLabel(exp.category, lang),
      exp.amount.toFixed(2),
      method,
      exp.note ?? '',
    ]);
  }

  const csvBody =
    '\uFEFF' + rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');

  triggerFileDownload(filename, csvBody, 'text/csv;charset=utf-8');
  return filename;
}

export function exportAssetsAsCsv(state: FinanceState, lang: AppLanguage): string {
  const today = getTodayDateKey();
  const filename = `headroom-assets-${today}.csv`;
  const isEn = lang === 'en';

  const headers = isEn
    ? [
        'Asset Name',
        'Category',
        'Amount (THB)',
        'Monthly Yield (THB)',
        'Emergency Fund',
        'Institution',
        'Updated',
        'Note',
      ]
    : [
        'ชื่อสินทรัพย์',
        'ประเภท',
        'มูลค่า (บาท)',
        'ดอกผลต่อเดือน (บาท)',
        'เงินสำรองฉุกเฉิน',
        'ธนาคาร / แพลตฟอร์ม',
        'อัปเดตล่าสุด',
        'หมายเหตุ',
      ];

  const rows: (string | number)[][] = [headers];
  const sorted = [...state.assets].sort((a, b) => b.amount - a.amount);

  for (const asset of sorted) {
    rows.push([
      asset.name,
      getAssetCategoryLabel(asset.category, lang),
      asset.amount.toFixed(2),
      (asset.monthlyYield ?? 0).toFixed(2),
      asset.isEmergencyFund ? (isEn ? 'Yes' : 'ใช่') : isEn ? 'No' : 'ไม่ใช่',
      asset.institution ?? '',
      asset.updatedAt,
      asset.note ?? '',
    ]);
  }

  const csvBody =
    '\uFEFF' + rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');

  triggerFileDownload(filename, csvBody, 'text/csv;charset=utf-8');
  return filename;
}

export function exportReceivablesAsCsv(state: FinanceState, lang: AppLanguage): string {
  const today = getTodayDateKey();
  const filename = `headroom-lent-money-${today}.csv`;
  const isEn = lang === 'en';

  const cardMap = new Map<string, string>();
  for (const card of state.creditCards) {
    cardMap.set(card.id, card.name);
  }
  const assetMap = new Map<string, string>();
  for (const asset of state.assets) {
    assetMap.set(asset.id, asset.name);
  }

  const headers = isEn
    ? [
        'Borrower',
        'Item / Reason',
        'Principal (THB)',
        'Total Repaid (THB)',
        'Remaining (THB)',
        'Status',
        'Funding Source',
        'Repayment Plan',
        'Installments',
        'Lend Date',
        'Next Due Date',
        'Repayment Entries',
        'Note',
      ]
    : [
        'ชื่อผู้ยืม',
        'รายการ / เหตุผล',
        'ยอดให้ยืม (บาท)',
        'รับคืนแล้ว (บาท)',
        'คงเหลือค้างคืน (บาท)',
        'สถานะ',
        'แหล่งเงินที่ใช้',
        'รูปแบบการคืน',
        'ความคืบหน้างวด',
        'วันที่ให้ยืม',
        'วันนัดคืนถัดไป',
        'จำนวนครั้งที่คืน',
        'หมายเหตุ',
      ];

  const rows: (string | number)[][] = [headers];
  const list = [...(state.receivables ?? [])].sort((a, b) =>
    b.lendDate.localeCompare(a.lendDate)
  );

  for (const rec of list) {
    const m = getReceivableMetrics(rec, today);
    const statusLabel =
      m.status === 'settled'
        ? isEn
          ? 'Settled'
          : 'คืนครบแล้ว'
        : m.status === 'overdue'
        ? isEn
          ? `Overdue (${m.daysOverdue}d)`
          : `เกินกำหนด (${m.daysOverdue} วัน)`
        : isEn
        ? 'Active'
        : 'ยังค้างคืน';

    const sourceLabel =
      rec.sourceType === 'cash'
        ? `${isEn ? 'Cash' : 'เงินสด'}: ${
            (rec.sourceAssetId && assetMap.get(rec.sourceAssetId)) ||
            (isEn ? 'Account' : 'บัญชีเงินสด')
          }`
        : rec.sourceType === 'card'
        ? `${isEn ? 'Card' : 'บัตร'}: ${
            (rec.sourceCardId && cardMap.get(rec.sourceCardId)) ||
            (isEn ? 'Credit Card' : 'บัตรเครดิต')
          }`
        : isEn
        ? 'Unlinked'
        : 'ไม่ผูกบัญชี';

    const planLabel =
      rec.repaymentMode === 'installment'
        ? isEn
          ? 'Monthly Installments'
          : 'ผ่อนคืนรายเดือน'
        : isEn
        ? 'Lump Sum / Partial'
        : 'คืนก้อนเดียว / ทยอยคืน';

    const instLabel =
      rec.repaymentMode === 'installment' && m.totalInstallments
        ? `${m.paidInstallments}/${m.totalInstallments}`
        : '-';

    rows.push([
      rec.borrowerName,
      rec.title,
      rec.principal.toFixed(2),
      m.totalRepaid.toFixed(2),
      m.remainingAmount.toFixed(2),
      statusLabel,
      sourceLabel,
      planLabel,
      instLabel,
      rec.lendDate,
      m.nextDueDate ?? '',
      rec.repayments.length,
      rec.note ?? '',
    ]);
  }

  const csvBody =
    '\uFEFF' + rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');

  triggerFileDownload(filename, csvBody, 'text/csv;charset=utf-8');
  return filename;
}

export function downloadIcsFile(monthKey: string, icsContent: string): string {
  const filename = `headroom-bills-${monthKey}.ics`;
  triggerFileDownload(filename, icsContent, 'text/calendar;charset=utf-8');
  return filename;
}

function unwrapBackupCandidate(
  parsed: unknown,
  depth = 0
): {
  candidate: Record<string, unknown> | null;
  exportedAt?: string;
  sourceSchemaVersion?: number;
  isHeadroomEnvelope?: boolean;
} {
  if (depth > 4) {
    return { candidate: null };
  }

  if (typeof parsed === 'string') {
    try {
      const inner = JSON.parse(parsed);
      return unwrapBackupCandidate(inner, depth + 1);
    } catch {
      return { candidate: null };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { candidate: null };
  }

  const obj = parsed as Record<string, unknown>;
  const isHeadroomEnvelope =
    typeof obj.app === 'string' && obj.app.toLowerCase().includes('headroom');
  const exportedAt =
    typeof obj.exportedAt === 'string'
      ? obj.exportedAt
      : typeof obj.createdAt === 'string'
      ? obj.createdAt
      : undefined;
  const sourceSchemaVersion =
    typeof obj.schemaVersion === 'number'
      ? obj.schemaVersion
      : typeof obj.version === 'number'
      ? obj.version
      : undefined;

  // Envelope formats: { app: 'Headroom', data: {...} }, { data: {...} }, { state: {...} }, { financeState: {...} }, { backup: {...} }, { payload: {...} }
  for (const wrapperKey of ['data', 'state', 'financeState', 'backup', 'payload']) {
    if (wrapperKey in obj && obj[wrapperKey] !== undefined && obj[wrapperKey] !== null) {
      const unwrapped = unwrapBackupCandidate(obj[wrapperKey], depth + 1);
      if (unwrapped.candidate) {
        return {
          candidate: unwrapped.candidate,
          exportedAt: exportedAt ?? unwrapped.exportedAt,
          sourceSchemaVersion: sourceSchemaVersion ?? unwrapped.sourceSchemaVersion,
          isHeadroomEnvelope: isHeadroomEnvelope || unwrapped.isHeadroomEnvelope,
        };
      }
    }
  }

  // Direct localStorage export dump: { headroom_local_finance_v1: "..." | {...} }
  if ('headroom_local_finance_v1' in obj) {
    const unwrapped = unwrapBackupCandidate(obj.headroom_local_finance_v1, depth + 1);
    if (unwrapped.candidate) {
      return {
        candidate: unwrapped.candidate,
        exportedAt: exportedAt ?? unwrapped.exportedAt,
        sourceSchemaVersion: sourceSchemaVersion ?? unwrapped.sourceSchemaVersion ?? 1,
        isHeadroomEnvelope: true,
      };
    }
  }

  return {
    candidate: obj,
    exportedAt,
    sourceSchemaVersion,
    isHeadroomEnvelope,
  };
}

export function parseBackupJsonText(rawText: string, lang: AppLanguage): ParsedBackupResult {
  const isEn = lang === 'en';
  const cleanedText = rawText.replace(/^\uFEFF/, '').trim();
  let parsed: unknown;

  try {
    parsed = JSON.parse(cleanedText);
  } catch {
    throw new Error(
      isEn
        ? 'Invalid JSON file format. Please choose a valid Headroom backup file.'
        : 'รูปแบบไฟล์ JSON ไม่ถูกต้อง กรุณาเลือกไฟล์สำรองจากแอป Headroom'
    );
  }

  const { candidate, exportedAt, sourceSchemaVersion, isHeadroomEnvelope } =
    unwrapBackupCandidate(parsed);

  if (!candidate) {
    throw new Error(
      isEn ? 'Backup file is empty or corrupted.' : 'ข้อมูลในไฟล์สำรองไม่สมบูรณ์'
    );
  }

  const hasNumericValue = (v: unknown) =>
    typeof v === 'number' ||
    (typeof v === 'string' && /^\s*[฿]?\s*-?\d/.test(v.replace(/,/g, '')));

  const looksValid =
    Boolean(isHeadroomEnvelope) ||
    Array.isArray(candidate.items) ||
    Array.isArray(candidate.debts) ||
    Array.isArray(candidate.bills) ||
    Array.isArray(candidate.incomes) ||
    Array.isArray(candidate.creditCards) ||
    Array.isArray(candidate.cards) ||
    Array.isArray(candidate.goals) ||
    Array.isArray(candidate.savingsGoals) ||
    Array.isArray(candidate.expenses) ||
    Array.isArray(candidate.dailyExpenses) ||
    Array.isArray(candidate.assets) ||
    Array.isArray(candidate.accounts) ||
    Array.isArray(candidate.cardPayments) ||
    Array.isArray(candidate.payments) ||
    Array.isArray(candidate.accountTransfers) ||
    Array.isArray(candidate.transfers) ||
    Array.isArray(candidate.receivables) ||
    Array.isArray(candidate.lentMoney) ||
    Array.isArray(candidate.loans) ||
    Array.isArray(candidate.expensePresets) ||
    Boolean(candidate.categoryBudgets && typeof candidate.categoryBudgets === 'object') ||
    hasNumericValue(candidate.monthlyIncome) ||
    hasNumericValue(candidate.income) ||
    hasNumericValue(candidate.salary) ||
    hasNumericValue(candidate.livingExpense) ||
    hasNumericValue(candidate.livingBudget);

  if (!looksValid) {
    throw new Error(
      isEn
        ? 'This JSON file does not contain recognized Headroom records.'
        : 'ไฟล์นี้ไม่มีโครงสร้างข้อมูลของ Headroom ที่รองรับ'
    );
  }

  const normalized = normalizeFinanceState({
    ...candidate,
    isSampleData: false,
  });

  const migratedFromLegacy =
    sourceSchemaVersion === undefined || sourceSchemaVersion < 3;

  return {
    state: normalized,
    exportedAt,
    sourceSchemaVersion,
    migratedFromLegacy,
  };
}
