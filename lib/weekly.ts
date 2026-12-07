/**
 * التقريرُ الأسبوعي — ما أُنجز وما هو قادم.
 *
 * طلبه ذياب الخميس في ٧ ديسمبر ٢٠٢٦: «تقريرٌ أسبوعيٌّ سابقٌ وآخرُ لاحقٌ
 * بالأعمال التي تمّ إنجازها والأعمال القادمة التي سيتمّ إنجازها».
 *
 * وبُني على ما في الدفاتر لا على ما يُستأنف إدخالُه:
 *
 * - **ما أُنجز** يُقرأ من **اعتماد المراحل**: فالدفعةُ لا تُعتمد إلّا
 *   بمعاينةٍ، وشرطُها نصُّ العمل نفسُه — «عند الانتهاء من مباني الدور
 *   الثاني». ولتاريخ الاعتماد لحظةٌ محفوظة، فيُعرف في أيِّ أسبوعٍ وقع.
 *   ويُضمّ إليه ما سُدِّد من مال وما صُرف على كلِّ مشروع، فالصرفُ أثرُ
 *   عملٍ جرى.
 *
 * - **وما هو قادم** لا يُقرأ من المواعيد: فليس في الدفاتر دفعةٌ واحدةٌ
 *   لها «موعدٌ متوقَّع» من مئتين وتسعٍ وتسعين. فلو بُني عليها لخرج
 *   النصفُ القادمُ فارغاً وقيل: لا عملَ قادم. وإنّما يُقرأ من **المرحلة
 *   التالية** في كلِّ عقدٍ عامل: أوّلُ دفعةٍ لم تُعتمد، وشرطُها هو
 *   العملُ المنتظَر. وذاك موجودٌ في كلِّ عقدٍ بلا إدخالٍ جديد.
 *
 * ومن كتب للمرحلة موعداً ظهر موعدُها، ومن لم يكتب ظهرت بلا موعدٍ ولم
 * تسقط — فالنقصُ يُبيَّن ولا يُسكَت عنه.
 */

import { round3 } from "./accounting";
import { dayOf } from "./today";
import type { InstallmentSplit, Movement } from "./accounting";
import type { Contractor } from "./storage";

const DAY = 86400000;

/** نافذةُ أيّامٍ — طرفاها داخلان */
export type Window = { from: string; to: string };

const shift = (iso: string, days: number): string => {
  const at = new Date(`${iso}T00:00:00Z`).getTime();
  if (!Number.isFinite(at)) return iso;
  return new Date(at + days * DAY).toISOString().slice(0, 10);
};

const within = (date: string, w: Window) =>
  Boolean(date) && date >= w.from && date <= w.to;

/**
 * نافذتا التقرير.
 *
 * والسابقةُ تنتهي باليوم لا بالسبت الماضي: من يقرأ تقريرَه يومَ الثلاثاء
 * يسأل عمّا جرى هذا الأسبوع، لا عمّا جرى قبل أربعة أيّام. فهي سبعةُ
 * أيّامٍ متدحرجةٌ تنتهي اليوم، والقادمةُ سبعةٌ تبدأ غداً.
 *
 * و`offset` يُزيح النافذتين أسابيعَ كاملةً إلى الوراء أو الأمام، فيُراجع
 * أسبوعاً مضى كما يُقرأ أسبوعُه.
 */
export function weekWindows(today: string, offset = 0): { past: Window; ahead: Window } {
  const anchor = shift(today, offset * 7);
  return {
    past: { from: shift(anchor, -6), to: anchor },
    ahead: { from: shift(anchor, 1), to: shift(anchor, 7) },
  };
}

/** مرحلةٌ اعتُمدت — عملٌ جرى ومُعايَن */
export type DoneStage = {
  contractNumber: string;
  name: string;
  project: string;
  number: number;
  /** نصُّ العمل كما في العقد */
  work: string;
  value: number;
  day: string;
  by: string;
  note: string;
  /** أُكِّد إنجازُها لا اعتُمدت وحدَها */
  confirmed: boolean;
  /** سُدِّدت — من الحركات المربوطة */
  paid: number;
};

/** مرحلةٌ منتظرة — أوّلُ ما لم يُعتمد من عقدٍ عامل */
export type NextStage = {
  contractNumber: string;
  name: string;
  project: string;
  number: number;
  work: string;
  value: number;
  /** الموعدُ المتوقَّع إن كُتب — وفارغٌ لا يُسقطها */
  expectedDate: string;
  /** الأيامُ إلى الموعد، سالبةٌ إن مضى — وصفرٌ لما لا موعدَ له */
  days: number;
  /** أوقِفت بسببٍ مكتوب */
  stalled: boolean;
  stalledReason: string;
  /** اعتُمدت المرحلةُ ولم يُدفع مالُها */
  approvedUnpaid: boolean;
};

/** صرفُ مشروعٍ في الأسبوع */
export type ProjectSpend = {
  project: string;
  total: number;
  count: number;
  /** أكبرُ بنودِه صرفاً */
  items: { name: string; total: number }[];
};

export type WeeklyReport = {
  past: Window;
  ahead: Window;
  done: DoneStage[];
  spend: ProjectSpend[];
  spendTotal: number;
  /** مستنداتٌ أُبرمت في الأسبوع */
  newDocs: { contractNumber: string; name: string; project: string; documentType: string; value: number }[];
  next: NextStage[];
  /** عقودٌ عاملةٌ لا دفعةَ فيها تنتظر — فُرِغت مراحلُها */
  noStage: { contractNumber: string; name: string; project: string }[];
  /** كم مرحلةً لها موعدٌ مكتوب — وبها يُعرف هل يُعتمد على المواعيد */
  withDates: number;
};

const paidOf = (
  movements: readonly Movement[],
  contractNumber: string,
  number: number
): number =>
  round3(
    movements
      .filter((m) => m.contractNumber === contractNumber)
      .reduce((sum, m) => {
        if (m.installmentNumber === number) return sum + m.amount;
        const split = (m.installmentSplits ?? []).find(
          (row: InstallmentSplit) => row.number === number
        );
        return split ? sum + (Number(split.amount) || 0) : sum;
      }, 0)
  );

export function weeklyReport(input: {
  contracts: readonly Contractor[];
  movements: readonly Movement[];
  today: string;
  offset?: number;
}): WeeklyReport {
  const { contracts, movements, today } = input;
  const { past, ahead } = weekWindows(today, input.offset ?? 0);

  const done: DoneStage[] = [];
  const next: NextStage[] = [];
  const noStage: WeeklyReport["noStage"] = [];
  let withDates = 0;

  for (const c of contracts) {
    const installments = c.installments ?? [];

    for (const i of installments) {
      if (i.expectedDate) withDates += 1;

      /*
        والمعتمَدُ في الأسبوع هو المنجَز. ويُقرأ تاريخُ التأكيد قبل
        الاعتماد: فالاعتمادُ معاينةُ المهندس، والتأكيدُ إقرارُ صاحب
        العمل — ومن أكَّد بعد أسبوعٍ فإنجازُه يومَ المعاينة لا يومَ
        إقراره.
      */
      const day = dayOf(i.approvedAt || "") || "";
      if (i.approved && within(day, past)) {
        done.push({
          contractNumber: c.contractNumber,
          name: c.name,
          project: c.project || "",
          number: i.number,
          work: i.condition || i.stage || "",
          value: round3(
            (Number(i.value) || 0) - (Number(i.deduction) || 0)
          ),
          day,
          by: i.approvedBy || "",
          note: i.approvalNote || "",
          confirmed: i.confirmed === true,
          paid: paidOf(movements, c.contractNumber, i.number),
        });
      }
    }

    /* والعقدُ المنتهي لا عملَ فيه يُنتظر */
    if (c.closure) continue;

    const open = installments.find((i) => !i.approved);
    if (!open) {
      if (installments.length > 0) {
        noStage.push({
          contractNumber: c.contractNumber,
          name: c.name,
          project: c.project || "",
        });
      }
      continue;
    }

    const at = open.expectedDate ? String(open.expectedDate).slice(0, 10) : "";
    const days = at
      ? Math.round(
          (new Date(`${at}T00:00:00Z`).getTime() -
            new Date(`${today}T00:00:00Z`).getTime()) /
            DAY
        )
      : 0;

    next.push({
      contractNumber: c.contractNumber,
      name: c.name,
      project: c.project || "",
      number: open.number,
      work: open.condition || open.stage || "",
      value: round3(
        (Number(open.value) || 0) - (Number(open.deduction) || 0)
      ),
      expectedDate: at,
      days,
      stalled: open.stalled === true,
      stalledReason: open.stalledReason || "",
      approvedUnpaid: false,
    });
  }

  /*
    وما اعتُمد ولم يُدفع مالُه عملٌ منتظرٌ أيضاً — لكنّه منتظرٌ منّا لا
    من المقاول. فيُضمّ إلى القادم ويُعلَّم، فمن قرأ «قادم» حسب أنّ
    عليه عملاً وعليه دفعٌ.
  */
  for (const c of contracts) {
    if (c.closure) continue;
    for (const i of c.installments ?? []) {
      if (!i.approved) continue;
      const paid = paidOf(movements, c.contractNumber, i.number);
      const value = round3((Number(i.value) || 0) - (Number(i.deduction) || 0));
      const external = Number(i.externalPaid) || 0;
      if (paid + external >= value - 0.001) continue;
      next.push({
        contractNumber: c.contractNumber,
        name: c.name,
        project: c.project || "",
        number: i.number,
        work: i.condition || i.stage || "",
        value: round3(value - paid - external),
        expectedDate: i.dueDate ? String(i.dueDate).slice(0, 10) : "",
        days: 0,
        stalled: false,
        stalledReason: "",
        approvedUnpaid: true,
      });
    }
  }

  /* صرفُ الأسبوع بالمشروع — والبنودُ داخلَه بأكبرها */
  const spendMap = new Map<string, { total: number; count: number; items: Map<string, number> }>();
  let spendTotal = 0;
  for (const m of movements) {
    if (!within(m.date, past)) continue;
    if (m.movementType !== "مصروف") continue;
    if (m.approval === "مرفوضة") continue;
    const key = m.project || "بلا مشروع";
    const row =
      spendMap.get(key) ?? { total: 0, count: 0, items: new Map<string, number>() };
    row.total = round3(row.total + m.amount);
    row.count += 1;
    const item = m.itemName || "بلا بند";
    row.items.set(item, round3((row.items.get(item) ?? 0) + m.amount));
    spendMap.set(key, row);
    spendTotal = round3(spendTotal + m.amount);
  }

  const spend: ProjectSpend[] = [...spendMap.entries()]
    .map(([project, row]) => ({
      project,
      total: row.total,
      count: row.count,
      items: [...row.items.entries()]
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 4),
    }))
    .sort((a, b) => b.total - a.total);

  const newDocs = contracts
    .filter((c) => within(String(c.contractDate || "").slice(0, 10), past))
    .map((c) => ({
      contractNumber: c.contractNumber,
      name: c.name,
      project: c.project || "",
      documentType: c.documentType || "عقد",
      value: c.contractValue,
    }));

  /* الأشدُّ أوّلاً: الموقوفُ، فما مضى موعدُه، فما لا موعدَ له، فالدفعُ */
  const rank = (r: NextStage) =>
    r.stalled ? 0 : r.approvedUnpaid ? 3 : r.expectedDate ? (r.days < 0 ? 1 : 2) : 2.5;

  return {
    past,
    ahead,
    done: done.sort((a, b) => a.day.localeCompare(b.day)),
    spend,
    spendTotal,
    newDocs,
    next: next.sort((a, b) => rank(a) - rank(b) || b.value - a.value),
    noStage,
    withDates,
  };
}
