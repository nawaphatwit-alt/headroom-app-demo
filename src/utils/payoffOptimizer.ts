import { DebtItem, InterestType } from '../types/debt';
import { addMonths, getInstallmentMetrics, roundCurrency } from './debtMath';

export type PayoffStrategy = 'snowball' | 'avalanche';

export interface PayoffDebtMilestone {
  id: string;
  name: string;
  interestType: InterestType;
  annualRate: number;
  startingBalance: number;
  monthlyPayment: number;
  baselineMonths: number;
  paidOffMonthIndex: number;
  paidOffMonthKey: string;
  monthsFaster: number;
  orderIndex: number;
}

export interface PayoffCurvePoint {
  monthIndex: number;
  monthKey: string;
  remainingTotal: number;
}

export interface PayoffStrategyResult {
  strategy: 'baseline' | PayoffStrategy;
  totalMonths: number;
  debtFreeMonth: string;
  totalPaid: number;
  totalInterestPaid: number;
  monthsSaved: number;
  interestSaved: number;
  payoffOrder: PayoffDebtMilestone[];
  monthlyCurve: PayoffCurvePoint[];
}

export interface PayoffComparison {
  hasInstallments: boolean;
  activeCount: number;
  totalRemainingBalance: number;
  totalMinimumMonthly: number;
  extraMonthly: number;
  baseline: PayoffStrategyResult;
  snowball: PayoffStrategyResult;
  avalanche: PayoffStrategyResult;
  recommended: PayoffStrategy;
}

interface InternalDebtState {
  id: string;
  name: string;
  interestType: InterestType;
  annualRate: number;
  monthlyRate: number;
  monthlyPayment: number;
  startingBalance: number;
  balance: number;
  baselineMonths: number;
  paidOffMonthIndex: number | null;
}

const MAX_SIM_MONTHS = 600;

function buildInitialDebts(items: DebtItem[]): InternalDebtState[] {
  const result: InternalDebtState[] = [];

  for (const item of items) {
    if (item.category !== 'installment') continue;
    const m = getInstallmentMetrics(item);
    if (m.remainingCount <= 0 || item.amount <= 0) continue;

    const interestType: InterestType = item.interestType ?? 'zero';
    const annualRate = interestType === 'zero' ? 0 : Math.max(0, item.interestRate ?? 0);
    const monthlyRate = annualRate > 0 ? annualRate / 100 / 12 : 0;

    // For effective rate loans, estimate present remaining principal from remaining payments;
    // for flat rate loans, derive effective equivalent principal so early payoff reflects interest relief.
    let startingBalance = m.remainingBalance;
    if (interestType === 'effective' && monthlyRate > 0) {
      const pv =
        (item.amount * (1 - Math.pow(1 + monthlyRate, -m.remainingCount))) / monthlyRate;
      startingBalance = roundCurrency(Math.min(m.remainingBalance, Math.max(0.01, pv)));
    } else if (interestType === 'flat' && annualRate > 0) {
      // Approximate remaining principal component vs contractual interest component
      const totalFactor = 1 + (annualRate / 100) * (m.total / 12);
      const estPrincipal = m.remainingBalance / totalFactor;
      startingBalance = roundCurrency(Math.min(m.remainingBalance, Math.max(0.01, estPrincipal)));
    }

    result.push({
      id: item.id,
      name: item.name,
      interestType,
      annualRate,
      monthlyRate:
        interestType === 'effective'
          ? monthlyRate
          : interestType === 'flat' && annualRate > 0
          ? (annualRate / 100 / 12) * 0.55 // Conservative early-payoff rebate equivalence for flat loans
          : 0,
      monthlyPayment: item.amount,
      startingBalance,
      balance: startingBalance,
      baselineMonths: m.remainingCount,
      paidOffMonthIndex: null,
    });
  }

  return result;
}

function runSimulation(
  seedDebts: InternalDebtState[],
  activeMonth: string,
  mode: 'baseline' | PayoffStrategy,
  extraMonthly: number
): Omit<PayoffStrategyResult, 'monthsSaved' | 'interestSaved'> {
  if (seedDebts.length === 0) {
    return {
      strategy: mode,
      totalMonths: 0,
      debtFreeMonth: activeMonth,
      totalPaid: 0,
      totalInterestPaid: 0,
      payoffOrder: [],
      monthlyCurve: [{ monthIndex: 0, monthKey: activeMonth, remainingTotal: 0 }],
    };
  }

  const debts: InternalDebtState[] = seedDebts.map((d) => ({ ...d }));
  const totalBaseMinimum = debts.reduce((sum, d) => sum + d.monthlyPayment, 0);
  const totalMonthlyBudget =
    mode === 'baseline' ? totalBaseMinimum : totalBaseMinimum + Math.max(0, extraMonthly);

  let monthIndex = 0;
  let totalPaid = 0;
  let totalInterestPaid = 0;
  const closedOrder: string[] = [];

  const monthlyCurve: PayoffCurvePoint[] = [
    {
      monthIndex: 0,
      monthKey: activeMonth,
      remainingTotal: roundCurrency(debts.reduce((s, d) => s + d.balance, 0)),
    },
  ];

  while (monthIndex < MAX_SIM_MONTHS && debts.some((d) => d.balance > 0.005)) {
    monthIndex += 1;

    // 1. Accrue monthly interest on remaining balances
    for (const d of debts) {
      if (d.balance <= 0.5) continue;
      if (d.monthlyRate > 0) {
        const interest = d.balance * d.monthlyRate;
        d.balance += interest;
        totalInterestPaid += interest;
      }
    }

    // 2. Pay scheduled minimum payment on each active debt
    let spentThisMonth = 0;
    for (const d of debts) {
      if (d.balance <= 0.5) continue;
      const minPay = Math.min(d.balance, d.monthlyPayment);
      d.balance -= minPay;
      totalPaid += minPay;
      spentThisMonth += minPay;

      if (d.balance <= 0.5) {
        d.balance = 0;
        if (d.paidOffMonthIndex === null) {
          d.paidOffMonthIndex = monthIndex;
          closedOrder.push(d.id);
        }
      }
    }

    // 3. Apply rollover + extra payment budget for Snowball / Avalanche
    if (mode !== 'baseline') {
      let leftover = Math.max(0, totalMonthlyBudget - spentThisMonth);
      while (leftover > 0.5) {
        const active = debts.filter((d) => d.balance > 0.5);
        if (active.length === 0) break;

        active.sort((a, b) => {
          if (mode === 'snowball') {
            if (Math.abs(a.balance - b.balance) > 1) return a.balance - b.balance;
            return b.annualRate - a.annualRate;
          }
          // Avalanche: highest annual rate first, tie-break smallest balance
          if (Math.abs(b.annualRate - a.annualRate) > 0.01) return b.annualRate - a.annualRate;
          return a.balance - b.balance;
        });

        const target = active[0];
        const extraPay = Math.min(target.balance, leftover);
        target.balance -= extraPay;
        totalPaid += extraPay;
        leftover -= extraPay;

        if (target.balance <= 0.5) {
          target.balance = 0;
          if (target.paidOffMonthIndex === null) {
            target.paidOffMonthIndex = monthIndex;
            closedOrder.push(target.id);
          }
        }
      }
    }

    const remainingTotal = roundCurrency(debts.reduce((s, d) => s + d.balance, 0));
    monthlyCurve.push({
      monthIndex,
      monthKey: addMonths(activeMonth, monthIndex - 1),
      remainingTotal,
    });
  }

  const payoffOrder: PayoffDebtMilestone[] = debts
    .map((d) => {
      const paidIdx = d.paidOffMonthIndex ?? monthIndex;
      const orderPos = closedOrder.indexOf(d.id);
      return {
        id: d.id,
        name: d.name,
        interestType: d.interestType,
        annualRate: d.annualRate,
        startingBalance: d.startingBalance,
        monthlyPayment: d.monthlyPayment,
        baselineMonths: d.baselineMonths,
        paidOffMonthIndex: paidIdx,
        paidOffMonthKey: addMonths(activeMonth, Math.max(0, paidIdx - 1)),
        monthsFaster: Math.max(0, d.baselineMonths - paidIdx),
        orderIndex: orderPos >= 0 ? orderPos + 1 : debts.length,
      };
    })
    .sort((a, b) => a.orderIndex - b.orderIndex || a.paidOffMonthIndex - b.paidOffMonthIndex);

  return {
    strategy: mode,
    totalMonths: monthIndex,
    debtFreeMonth: addMonths(activeMonth, Math.max(0, monthIndex - 1)),
    totalPaid: roundCurrency(totalPaid),
    totalInterestPaid: roundCurrency(totalInterestPaid),
    payoffOrder,
    monthlyCurve,
  };
}

export function simulateDebtPayoff(
  items: DebtItem[],
  activeMonth: string,
  extraMonthly: number
): PayoffComparison {
  const seed = buildInitialDebts(items);
  const safeExtra = roundCurrency(Math.max(0, extraMonthly));

  const baselineRaw = runSimulation(seed, activeMonth, 'baseline', 0);
  const snowballRaw = runSimulation(seed, activeMonth, 'snowball', safeExtra);
  const avalancheRaw = runSimulation(seed, activeMonth, 'avalanche', safeExtra);

  const baseline: PayoffStrategyResult = {
    ...baselineRaw,
    monthsSaved: 0,
    interestSaved: 0,
  };

  const snowball: PayoffStrategyResult = {
    ...snowballRaw,
    monthsSaved: Math.max(0, baseline.totalMonths - snowballRaw.totalMonths),
    interestSaved: roundCurrency(
      Math.max(0, baseline.totalInterestPaid - snowballRaw.totalInterestPaid)
    ),
  };

  const avalanche: PayoffStrategyResult = {
    ...avalancheRaw,
    monthsSaved: Math.max(0, baseline.totalMonths - avalancheRaw.totalMonths),
    interestSaved: roundCurrency(
      Math.max(0, baseline.totalInterestPaid - avalancheRaw.totalInterestPaid)
    ),
  };

  // Recommend Avalanche if it saves strictly more interest (>= 100 THB), otherwise Snowball for faster early wins
  const recommended: PayoffStrategy =
    avalanche.interestSaved - snowball.interestSaved >= 100 ? 'avalanche' : 'snowball';

  return {
    hasInstallments: seed.length > 0,
    activeCount: seed.length,
    totalRemainingBalance: roundCurrency(seed.reduce((s, d) => s + d.startingBalance, 0)),
    totalMinimumMonthly: roundCurrency(seed.reduce((s, d) => s + d.monthlyPayment, 0)),
    extraMonthly: safeExtra,
    baseline,
    snowball,
    avalanche,
    recommended,
  };
}
