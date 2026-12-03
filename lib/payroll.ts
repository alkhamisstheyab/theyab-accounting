/**
 * نظام الرواتب — المحرّك والقواعد.
 *
 * القيم القانونية (ساعات العمل، نسب الإضافي، الإجازات، مكافأة نهاية الخدمة)
 * مستمدّة من قانون العمل في القطاع الأهلي رقم 6 لسنة 2010، ومُخزَّنة
 * كإعدادات قابلة للتعديل لا كثوابت في الشيفرة — القوانين تتغيّر، ونسب
 * التأمينات الاجتماعية تحديداً عُدّلت أكثر من مرة.
 *
 * على صاحب النظام التأكد من القيم لدى الهيئة العامة للقوى العاملة
 * والتأمينات الاجتماعية قبل الاعتماد عليها في صرف فعلي.
 */

import { round3 } from "./accounting";

/* ------------------------------------------------------------------ */
/* الموظف                                                              */
/* ------------------------------------------------------------------ */

export type WageType = "شهري" | "يومي";

export type Allowance = { name: string; amount: number };

export type Employee = {
  id: string;
  code: string;
  name: string;
  civilId: string;
  nationality: string;
  /** التأمينات الاجتماعية تخص الكويتيين وحدهم */
  isKuwaiti: boolean;

  /**
   * أمشتركٌ في التأمينات الاجتماعية على هذه الشركة؟
   *
   * الجنسية لا تكفي: الاشتراك يقع على الكويتي **المسجَّل على الشركة**.
   * ومن له عملٌ أصليٌّ يُؤمَّن عليه منه — كصاحب المكافأة الذي يعمل في
   * جهةٍ حكومية — لا تُسجّله الشركة ولا تخصم منه، وإن كان كويتياً.
   *
   * وغيرُ المحدَّد يتبع الجنسية، فلا تتغيّر حسابات من سُجّل قبل الحقل.
   */
  insured?: boolean;
  jobTitle: string;
  /** إداري أو موقع — يحدّد حساب المصروف */
  department: string;
  /** المشروع لعمال المواقع، فارغ للإداريين */
  project: string;
  hireDate: string;
  /** فارغ يعني على رأس العمل */
  endDate: string;
  wageType: WageType;
  /** الأجر الفعلي المستحق: شهري أو يومي بحسب النوع — أساس كل احتساب */
  basicWage: number;
  /**
   * الراتب المسجّل في ملف وزارة الشؤون / إذن العمل.
   *
   * قد يخالف الأجر الفعلي، ويُستعمل في المخاطبات الرسمية وشهادات الراتب
   * لا في احتساب المسيّر. صفر يعني غير مسجّل أو مطابق للفعلي.
   */
  registeredWage: number;
  /**
   * يُحوَّل له الأجرُ المسجَّل كاملاً ويُعيد الفرق.
   *
   * وأصلُ كشف الشؤون أن يُرفع كما في الملفّ لا يزيد ولا ينقص. لكنّ
   * الحسابَ كان يقصره على الصافي — «لا يُحوَّل ما ليس مستحقاً» — فمن
   * أجرُه الفعليُّ أقلُّ من مسجَّله ظهر في الكشف بالفعليّ وعُلّم
   * ناقصاً، وذاك يُقرأ في الوزارة أنّ الموظفَ أُخذ من راتبه الرسمي.
   *
   * وقرار صاحب الشركة في م. نوح (٢ نوفمبر ٢٠٢٦): «اتفقنا أن يكون
   * راتبه في الشؤون ٦٠٠ دينار ويعيد بعد أن ينزل له الراتب في حسابه
   * ١٥٠ إلى حساب الشركة». فيُحوَّل المسجَّلُ كاملاً، ويُعرض الفرقُ
   * مبلغاً يُستردّ — ويبقى معروضاً حتى يُقيَّد ردُّه.
   *
   * وهو خيارٌ لكلِّ موظفٍ بنفسه لا قاعدةٌ عامّة: فمن نقص صافيه بغيابٍ
   * أو سدادِ سلفةٍ لا يُحوَّل له ما لم يستحقّه.
   */
  payRegisteredInFull: boolean;
  /**
   * ما يُعيده إلى حساب الشركة كلَّ شهرٍ بعد نزول راتبه.
   *
   * وثلاثةٌ عند الشركة على هذا، ولكلٍّ سببٌ غيرُ سبب الآخر: نوحٌ يُعيد
   * **فرقَ** المسجَّل عن الفعليّ، وسامي الأسد يُعيد **راتبَه كلَّه** —
   * ومسجَّلُه يساوي فعليَّه فلا فرقَ يُحتسب — وخالدٌ يُعيد **راتبَ
   * الملفّ** ثمّ تُدفع أعمالُه وحدَها.
   *
   * فلا يُستنبط المبلغُ من فرقٍ: يُكتب صريحاً. وصفرٌ يعني لا شيء — إلا
   * من اختير له `payRegisteredInFull` فيُحتسب فرقُه.
   */
  monthlyRefund: number;
  allowances: Allowance[];
  /** رقم الآيبان لكشوف التحويل البنكي */
  iban: string;
  /**
   * حساب المصروف الذي يُرحّل إليه أجر هذا الشخص.
   *
   * لا يصحّ افتراضه من الجهة وحدها: المهندس قد يُحمَّل على تكاليف المشاريع،
   * وما يُصرف للشريك مكافأةً لا يُقيَّد رواتبَ إدارية. فارغ يعني استعمال
   * الافتراضي بحسب الجهة.
   */
  wageAccount: string;
  /** يوم الراحة الأسبوعية */
  restDay: string;
  active: boolean;
  passportNumber: string;

  /**
   * بريد الموظف الإلكتروني.
   *
   * يُحفظ ليُرجَع إليه: إرسال كشف راتبٍ أو شهادة راتبٍ أو إشعار، ومخاطبةُ
   * من انتهت خدمته في أمرٍ يخصّ مستحقّه. وليس مطلوباً — فكثيرٌ من عمّال
   * المواقع لا بريد لهم، ولا يُوقف ذلك ملفّاً ولا مسيّراً.
   */
  email?: string;
  /**
   * بداية إذن العمل والإقامة.
   *
   * تُسأل عنها الشؤون عند التجديد، وتُكتب في معاملات العمالة. ووجودها
   * في الملفّ يُغني عن الرجوع إلى الورق في كل مرة.
   */
  workPermitStart?: string;
  residencyStart?: string;
  workPermitExpiry: string;
  residencyExpiry: string;
  notes: string;
  /** تقييماتُ عمله — تُكتب في ملفّه ولا تُحذف، فتاريخُه يُقرأ */
  reviews?: WorkReviewRow[];
  /**
   * فترةُ التجربة — مئةُ يومِ عملٍ ثمّ تثبيتٌ أو إنهاء.
   *
   * وغيابُها يعني أنّه ليس تحت تجربة: فمن سُجّل قبل هذا الحقل لا
   * تُفتح له تجربةٌ من تلقائها، وهو على رأس العمل منذ سنين.
   *
   * ولا تمسّ `hireDate`: مدّةُ التجربة جزءٌ من الخدمة، ومكافأةُ نهاية
   * الخدمة تُحسب من التعيين كما كانت. وتفصيلُها في lib/probation.ts.
   */
  probation?: ProbationRow;
};

/**
 * حدُّ الجزاء في قانون العمل الكويتي (٦/٢٠١٠، المادة ٤٣).
 *
 * لا يُجاوز الجزاءُ عن المخالفة الواحدة أجرَ **خمسة أيام**، ولا يُجاوز
 * مجموعُ ما يُخصم في الشهر أجرَ **خمسة أيام**.
 *
 * ويُنبَّه إليه ولا يُمنع: قد يكون في الواقعة ما يُوجب أكثر فيُفصل أو
 * يُسوّى بغير الخصم، والقرار لصاحبه — لكن ألّا يقع عن غير علم.
 */
export const PENALTY_MAX_DAYS = 5;

/** سلف الموظفين — يُقفَل بخصم السداد من الراتب */
export const EMPLOYEE_ADVANCE_ACCOUNT = "1240";

export const WEEK_DAYS = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

export const DEPARTMENTS = ["إداري", "موقع"];

/** حساب المصروف الافتراضي بحسب الجهة */
export const defaultWageAccount = (department: string): string =>
  department === "موقع" ? "5130" : "6110";

export const wageAccountOf = (employee: Employee): string =>
  employee.wageAccount || defaultWageAccount(employee.department);

/* ------------------------------------------------------------------ */
/* إعدادات الرواتب                                                     */
/* ------------------------------------------------------------------ */

export type SickLeaveTier = { days: number; rate: number };

export type PayrollSettings = {
  dailyHours: number;
  weeklyHours: number;
  ramadanWeeklyHours: number;
  /** الأيام المعتمدة في الشهر لاشتقاق أجر اليوم من الراتب الشهري */
  monthDays: number;

  overtimeRate: number;
  restDayRate: number;
  holidayRate: number;
  maxOvertimeDaily: number;
  maxOvertimeYearly: number;

  annualLeaveDays: number;
  sickLeaveTiers: SickLeaveTier[];

  /** مكافأة نهاية الخدمة */
  eosFirstYears: number;
  eosDaysPerYearFirst: number;
  eosDaysPerYearAfter: number;
  eosCapMonths: number;

  /** حد الخصم من الأجر لسداد الديون */
  maxDeductionPercent: number;

  /**
   * وعاء احتساب الأجر: الأساسي وحده أم الأساسي مع البدلات.
   *
   * القانون يعرّف «الأجر» تعريفين بحسب السياق، والعرف يختلف بين المنشآت،
   * فالخيار متروك لصاحب النظام بعد مراجعة مستشاره.
   */
  overtimeOnGrossWage: boolean;
  eosOnGrossWage: boolean;

  /** التأمينات الاجتماعية — للكويتيين. تُترك صفراً حتى تؤكَّد النسب */
  socialInsuranceEnabled: boolean;
  socialInsuranceEmployee: number;
  socialInsuranceEmployer: number;
  socialInsuranceCeiling: number;
};

/**
 * القيم الابتدائية من قانون العمل رقم 6/2010.
 * نسب التأمينات صفر عمداً — لا أضع رقماً لم يؤكّده صاحب النظام.
 */
export const defaultPayrollSettings = (): PayrollSettings => ({
  dailyHours: 8,
  weeklyHours: 48,
  ramadanWeeklyHours: 36,
  monthDays: 30,

  overtimeRate: 1.25,
  restDayRate: 1.5,
  holidayRate: 2,
  maxOvertimeDaily: 2,
  maxOvertimeYearly: 180,

  annualLeaveDays: 30,
  sickLeaveTiers: [
    { days: 15, rate: 1 },
    { days: 10, rate: 0.75 },
    { days: 10, rate: 0.5 },
    { days: 10, rate: 0.25 },
    { days: 30, rate: 0 },
  ],

  eosFirstYears: 5,
  eosDaysPerYearFirst: 15,
  eosDaysPerYearAfter: 30,
  eosCapMonths: 18,

  maxDeductionPercent: 10,

  // الافتراض الأحوط للموظف: البدلات داخلة في وعاء الاحتساب
  overtimeOnGrossWage: true,
  eosOnGrossWage: true,

  socialInsuranceEnabled: false,
  socialInsuranceEmployee: 0,
  socialInsuranceEmployer: 0,
  socialInsuranceCeiling: 0,
});

/* ------------------------------------------------------------------ */
/* الحضور                                                              */
/* ------------------------------------------------------------------ */

export const ATTENDANCE_STATUSES = [
  "حاضر",
  "غياب بعذر",
  "غياب بدون عذر",
  "إجازة سنوية",
  "إجازة مرضية",
  "عطلة رسمية",
  "راحة أسبوعية",
] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/**
 * تقييماتُ عمله — يوميّةً أو أسبوعيّةً أو شهريّة.
 *
 * وموضعُها الموظَّفُ نفسُه: فالتقييمُ له لا لشهر، وتاريخُه يُقرأ من
 * أوّله إلى آخره في ملفٍّ واحد. ولو كان في مجموعةٍ مستقلّةٍ لاحتاج
 * جدولاً ثالثاً بلا حاجة — والصفُّ ذو وجهين، فالحقلُ ينزل في jsonb.
 */
import type { WorkReview as WorkReviewRow } from "./reviews";
export type { WorkReview } from "./reviews";
import type { Probation as ProbationRow } from "./probation";
export type { Probation } from "./probation";

export type AttendanceDay = {
  id: string;
  employeeId: string;
  /** yyyy-mm-dd */
  date: string;
  status: AttendanceStatus;
  /** ساعات العمل العادية */
  hours: number;
  /** ساعات إضافية في يوم عمل عادي */
  overtimeHours: number;
  /** ساعات عمل في يوم الراحة الأسبوعية */
  restDayHours: number;

  /**
   * جزاءٌ على مخالفةٍ وقعت في هذا اليوم — بالدينار.
   *
   * يُثبت في يومه لا في آخر الشهر: من أُثبت عليه بعد ثلاثين يوماً نسي
   * الواقعة وجادل فيها، ومن أُثبت عليه في حينه عَلِم. ويُثبته المهندس
   * المشرف أو الإدارة، ولا يدخل المسيّر حتى تُقرّه الإدارة.
   *
   * وهو غير خصم الغياب: ذاك أجرُ يومٍ لم يُعمل، وهذا جزاءٌ على تقصيرٍ
   * في يومٍ عُمل.
   */
  penalty?: number;

  /**
   * سبب الجزاء — ولا يُحفظ جزاءٌ بغيره.
   *
   * الرقم بلا سببٍ مكتوب لا يُدافَع عنه أمام صاحبه بعد شهور، ولا أمام
   * مفتّش العمل.
   */
  penaltyReason?: string;

  /** من أثبته */
  penaltyBy?: string;

  /**
   * إقرار الإدارة.
   *
   * المهندس يرى التقصير ولا يملك المال، والإدارة تملكه ولا ترى الموقع.
   * فلا يُخصم من أجر رجلٍ إلا بتوقيعين — إلا أن يُثبته صاحب الإقرار
   * نفسه فيُقرّ في حينه.
   */
  penaltyApproved?: boolean;
  penaltyApprovedBy?: string;
  penaltyApprovedAt?: string;

  /**
   * مكافأةٌ على إحسانٍ في هذا اليوم — بالدينار.
   *
   * وكان الاستثناءُ للغياب وحده: يُثبت على المقصّر جزاؤه، ولا يُثبت
   * للمحسن شيء. فصار العاملُ يَعرف أنّ تقصيرَه يُحسَب ولا يَعرف أنّ
   * إحسانَه يُحسَب — وتلك رقابةٌ بنصف وجه.
   *
   * وهي مقابلُ الجزاء بعينه، فلها حرزُه: تُثبت في يومها لا في آخر
   * الشهر — فما نُسي سببُه لم يُدافَع عنه ولم يُشكر عليه — ولها سببٌ
   * مكتوب، ولا تدخل المسيَّر حتى تُقرَّ.
   *
   * وتختلف عن «الإضافي»: ذاك أجرُ ساعاتٍ عُمِلت بحساب، وهذه تقديرٌ
   * على إحسانٍ لا يُقاس بالساعة.
   */
  bonus?: number;

  /** سببُها — ولا تُحفظ مكافأةٌ بغيره، كالجزاء */
  bonusReason?: string;

  /** من أثبتها — المهندسُ المشرفُ غالباً، فهو من يرى الموقع */
  bonusBy?: string;

  /**
   * أمرُ صاحب الشركة.
   *
   * «ولا تحوَّل إلى مكافأةٍ إلا بأمرٍ منّي» — وهذا نصُّ قراره. فالمهندسُ
   * يرى الإحسانَ ولا يملك المال، والإدارةُ تملكه. فلا يُزاد في أجر
   * رجلٍ إلا بتوقيعين، كما لا يُخصم منه إلا بتوقيعين.
   */
  bonusApproved?: boolean;
  bonusApprovedBy?: string;
  bonusApprovedAt?: string;
  /** ساعات عمل في عطلة رسمية */
  holidayHours: number;
  note: string;
};

/** الحالات التي تُحتسب يوماً مدفوعاً كاملاً */
const PAID_FULL: AttendanceStatus[] = [
  "حاضر",
  "إجازة سنوية",
  "عطلة رسمية",
  "راحة أسبوعية",
];

/** الحالات التي تُخصم من الأجر */
export const isUnpaid = (status: AttendanceStatus) =>
  status === "غياب بدون عذر";

/* ------------------------------------------------------------------ */
/* الأجر                                                               */
/* ------------------------------------------------------------------ */

export const totalAllowances = (employee: Employee): number =>
  round3(employee.allowances.reduce((sum, a) => sum + (a.amount || 0), 0));

/**
 * أجر اليوم.
 *
 * `includeAllowances` يحدّد الوعاء: الأساسي وحده أم مع البدلات — وهو خيار
 * قانوني يختلف بين الإضافي ونهاية الخدمة، فيُمرَّر صراحةً لا يُفترض.
 */
export function dailyWage(
  employee: Employee,
  settings: PayrollSettings,
  includeAllowances = false
): number {
  const monthly =
    employee.basicWage + (includeAllowances ? totalAllowances(employee) : 0);

  if (employee.wageType === "يومي") {
    // الأجر اليومي: البدلات شهرية فتُقسَّم على أيام الشهر
    return round3(
      employee.basicWage +
        (includeAllowances
          ? totalAllowances(employee) / (settings.monthDays || 30)
          : 0)
    );
  }
  return round3(monthly / (settings.monthDays || 30));
}

/** أجر الساعة = أجر اليوم ÷ ساعات اليوم */
export function hourlyWage(
  employee: Employee,
  settings: PayrollSettings,
  includeAllowances = false
): number {
  return round3(
    dailyWage(employee, settings, includeAllowances) / (settings.dailyHours || 8)
  );
}

/* ------------------------------------------------------------------ */
/* احتساب راتب موظف عن شهر                                             */
/* ------------------------------------------------------------------ */

export type PayrollLine = {
  employeeId: string;
  employeeName: string;
  wageType: WageType;
  department: string;
  project: string;

  /** أيام العمل المحتسبة */
  paidDays: number;
  absentDays: number;
  /** أيام إجازة مرضية وما خُصم منها */
  sickDays: number;
  sickDeduction: number;

  basic: number;
  allowances: number;
  overtimeHours: number;
  overtimePay: number;
  restDayHours: number;
  restDayPay: number;
  holidayHours: number;
  holidayPay: number;

  gross: number;
  absenceDeduction: number;
  otherDeductions: number;

  /**
   * مجموع الجزاءات المُقرّة في هذا الشهر.
   *
   * مستقلٌّ عن «خصومات أخرى» عمداً: الموظف يرى في كشفه لماذا نقص أجره،
   * وبأيّ يومٍ وبأيّ سبب. والمدسوس في بندٍ عامّ يُورث خصومةً لا تنتهي.
   */
  penalties: number;

  /** تفصيل الجزاءات — يومها ومبلغها وسببها، ليُطبع في كشف الراتب */
  penaltyLines: { date: string; amount: number; reason: string }[];

  /**
   * المكافآتُ المأمورُ بها — تُزاد على الأجر.
   *
   * ومستقلّةٌ عن «البدلات» عمداً: البدلُ حقٌّ ثابتٌ في العقد يُصرف كلَّ
   * شهر، والمكافأةُ تقديرٌ على إحسانٍ في يومٍ بعينه. ولو خُلطا لظنّ
   * العاملُ المكافأةَ حقّاً دائماً، فيُطالب بها شهراً لم يُحسن فيه.
   */
  bonuses: number;

  /** تفصيلُها — يومها ومبلغها وسببها، ليُقرأ في كشف الراتب فيُشكر عليه */
  bonusLines: { date: string; amount: number; reason: string }[];

  /**
   * ما خُصم من الراتب سداداً لسلفةٍ سابقة.
   *
   * وهو غير «الخصومات الأخرى»: تلك جزاءٌ أو تسويةٌ تُنقص المصروف، وهذا
   * استردادُ مالٍ سُلّم سلفاً — فيُقفل به حساب سلف الموظفين، ويبقى
   * الراتب مصروفاً بكامله.
   */
  advanceDeduction: number;
  socialInsurance: number;
  totalDeductions: number;
  net: number;

  /** تنبيهات: تجاوز حد الإضافي أو حد الخصم */
  warnings: string[];
};

/* ------------------------------------------------------------------ */
/* كشفا التحويل البنكي                                                 */
/* ------------------------------------------------------------------ */

/**
 * الرواتب تنزل بكشفين لا بكشفٍ واحد.
 *
 * الأول: الأجر المسجَّل في ملفّ الشركة بوزارة الشؤون — يُرفع كما هو في
 * الملفّ، لا يزيد ولا ينقص، وإلا ظهر الموظف مأخوذاً من راتبه الرسمي.
 * والثاني: تكملةُ أجره الفعلي — بدلاته وما بقي له.
 *
 * ومن لا أجر مسجَّل له — صاحبُ المكافأة، ومن لم يُسجَّل على الشركة بعد —
 * فكلُّ ما له في كشف التكملة.
 *
 * والخصومات كلُّها من التكملة: غيابٌ أو سدادُ سلفةٍ أو جزاء. فإن زادت
 * على التكملة لم يبقَ إلا أن يُنقص المسجَّل، وذلك ما يُنبَّه إليه.
 */
export type TransferLine = {
  employeeId: string;
  employeeName: string;
  iban: string;
  /** ما يُحوَّل في كشف الشؤون */
  registered: number;
  /** ما يُحوَّل في كشف التكملة */
  topUp: number;
  /** الصافي المستحقّ — مجموع الكشفين */
  net: number;
  /** الخصم تجاوز التكملة فاضطُرّ إلى المسجَّل */
  short: boolean;
  /**
   * ما يُعيده الموظفُ بعد نزول راتبه.
   *
   * ولا يكون إلا لمن اختير له `payRegisteredInFull`: حُوّل له المسجَّلُ
   * كاملاً وأجرُه الفعليُّ أقلُّ منه، فالفرقُ دَينٌ عليه حتى يردّه.
   */
  refund: number;
};

export type TransferSheets = {
  lines: TransferLine[];
  registeredTotal: number;
  topUpTotal: number;
  netTotal: number;
  /** من نقص مسجَّلهم لأن خصمهم تجاوز تكملتهم */
  shortfalls: TransferLine[];
  /** ما يُنتظر ردُّه — مجموعاً ومَن عليه */
  refundTotal: number;
  refunds: TransferLine[];
};

/**
 * بيانُ قيد استرداد فرق الأجر المسجَّل.
 *
 * ونصُّه واحدٌ في موضعين: يُكتب به القيدُ، ويُعرف به أنّه كُتب. فلو
 * اختلف الموضعان ظهر الزرُّ أبداً وكُتب القيدُ مرّتين — ومالٌ يرجع
 * مرّةً لا يُقيَّد مرّتين.
 */
export const refundDescription = (name: string, monthName: string): string =>
  `استرداد من راتب ${monthName} — ${name}`;

/**
 * بيانُ قيد إيداع ما استُردّ.
 *
 * فالمستردُّ يرجع نقداً مبلغاً واحداً من ثلاثةٍ ثمّ يُودع في الحساب —
 * وقيدُ الإيداع واحدٌ لا ثلاثة، لأنّ الإيداعَ واحد.
 */
export const refundDepositDescription = (monthName: string): string =>
  `إيداع المستردّ من رواتب ${monthName}`;

/**
 * ما يخرج من البنك فعلاً لهذا الموظّف.
 *
 * وهو الصافي لكلِّ أحد، إلّا من اتُّفق معه على أن يُحوَّل له المسجَّلُ
 * في ملفّ الشؤون كاملاً ويُعيد الفرق: فذاك يخرج له **المسجَّل**.
 *
 * وعلّةُ وجودها أنّ الدفاتر كانت تُقيّد الصافي والبنكُ يدفع المسجَّل،
 * فيبقى الفرقُ خارجَ الدفاتر إلى الأبد. وقعت في مسيّر نوفمبر ٢٠٢٦:
 * م. نوح أجرُه ٤٥٠ ومسجَّلُه ٦٠٠، فرُحّل ٤٥٠ وخرج من البنك ٦٠٠ —
 * ومئةٌ وخمسون لا يعرفها دفترٌ ولا يردّها قيد. ولوحةُ الاسترداد كانت
 * تعرض زرَّها، ولو ضُغط لأنقص مصروفَه إلى ٣٠٠: يُنقص ما لم يُقيَّد.
 *
 * فيُقيَّد ما خرج، ويُقيَّد ما رجع، ويستوي الدفترُ مع كشف البنك.
 */
export function bankPaid(employee: Employee | undefined, net: number): number {
  const registeredWage = round3(Number(employee?.registeredWage) || 0);
  const value = round3(net);
  const inFull = employee?.payRegisteredInFull === true && registeredWage > 0;
  const registered = inFull
    ? registeredWage
    : round3(Math.min(registeredWage, Math.max(value, 0)));
  return round3(registered + Math.max(round3(value - registered), 0));
}

export function transferSheets(
  lines: PayrollLine[],
  employees: Employee[]
): TransferSheets {
  const rows: TransferLine[] = [];

  for (const line of lines) {
    const employee = employees.find((e) => e.id === line.employeeId);
    const registeredWage = round3(Number(employee?.registeredWage) || 0);
    const net = round3(line.net);

    /*
      المسجَّل لا يتجاوز الصافي: لا يُحوَّل ما ليس مستحقاً.

      إلا من اتُّفق معه على أن يُحوَّل له المسجَّلُ كاملاً ويعيد الفرق،
      فذاك يُرفع كما في ملفّ الشؤون — والفرقُ يُعرض مبلغاً يُستردّ.
    */
    const inFull = employee?.payRegisteredInFull === true && registeredWage > 0;
    const registered = inFull
      ? registeredWage
      : round3(Math.min(registeredWage, Math.max(net, 0)));
    const difference = round3(net - registered);
    const topUp = Math.max(difference, 0);

    /*
      المستردُّ: ما كُتب صريحاً في ملفّه، وإلّا فرقُ المسجَّل عن الفعليّ.

      والصريحُ مقدَّمٌ لأنّ أسبابَ الردِّ ليست واحدة: من يُعيد راتبَه
      كلَّه مسجَّلُه يساوي فعليَّه فلا فرقَ يُحتسب له، فلو بُني الأمرُ
      على الفرق وحدَه لم يظهر له شيء.

      ولا يُستردُّ أكثرُ من الذي حُوّل له — فردُّ ما لم يُقبَض دعوى.
    */
    /* والمحوَّلُ من مصدرٍ واحد: ما يُقيَّد في الدفاتر هو ما يُستردُّ منه */
    const received = bankPaid(employee, net);
    const declared = round3(Number(employee?.monthlyRefund) || 0);
    const gap = Math.max(round3(-difference), 0);
    const refund = Math.min(declared > 0 ? declared : gap, Math.max(received, 0));

    rows.push({
      employeeId: line.employeeId,
      employeeName: line.employeeName,
      iban: employee?.iban ?? "",
      registered,
      topUp,
      net,
      short: registeredWage > 0 && registered < registeredWage - 0.0005,
      refund,
    });
  }

  const sum = (pick: (r: TransferLine) => number) =>
    round3(rows.reduce((total, r) => total + pick(r), 0));

  return {
    lines: rows,
    registeredTotal: sum((r) => r.registered),
    topUpTotal: sum((r) => r.topUp),
    netTotal: sum((r) => r.net),
    shortfalls: rows.filter((r) => r.short),
    refundTotal: sum((r) => r.refund),
    refunds: rows.filter((r) => r.refund > 0),
  };
}

/**
 * يحسب راتب موظف عن شهر من سجلات حضوره.
 *
 * الشهري: يبدأ بالراتب كاملاً ويُخصم منه الغياب بدون عذر.
 * اليومي: يُحتسب من أيام الحضور الفعلية لا من راتب مفترض.
 */
export function computePayrollLine(input: {
  employee: Employee;
  attendance: AttendanceDay[];
  settings: PayrollSettings;
  otherDeductions?: number;
  /** سداد سلفة يُخصم من هذا الراتب */
  advanceDeduction?: number;
  yearOvertimeHours?: number;
}): PayrollLine {
  const { employee, attendance, settings } = input;
  // الخصم عن الغياب من الأجر الأساسي؛ والإضافي من الوعاء الذي اختاره النظام
  const day = dailyWage(employee, settings);
  const hour = hourlyWage(employee, settings, settings.overtimeOnGrossWage);
  const warnings: string[] = [];

  let paidDays = 0;
  let absentDays = 0;
  let sickDays = 0;
  let sickDeduction = 0;
  let overtimeHours = 0;
  let restDayHours = 0;
  let holidayHours = 0;
  let penalties = 0;
  const penaltyLines: { date: string; amount: number; reason: string }[] = [];
  let bonuses = 0;
  const bonusLines: { date: string; amount: number; reason: string }[] = [];

  // ترتيب الأيام المرضية يحدّد شريحتها، فالحساب يتبع التسلسل الزمني
  const sorted = [...attendance].sort((a, b) => a.date.localeCompare(b.date));
  let sickCounter = 0;

  for (const record of sorted) {
    /*
      الجزاء المُقرّ وحده يُخصم. والمُثبت الذي لم تُقرّه الإدارة يبقى
      معلّقاً ولا يمسّ أجراً — كالحركة التي تنتظر اعتماداً.
    */
    const penalty = round3(record.penalty ?? 0);
    if (penalty > 0 && record.penaltyApproved) {
      penalties = round3(penalties + penalty);
      penaltyLines.push({
        date: record.date,
        amount: penalty,
        reason: record.penaltyReason ?? "",
      });
    }

    /*
      والمكافأةُ المأمورُ بها وحدَها تُزاد. والمُثبتةُ التي لم يأمر بها
      صاحبُ الشركة تبقى معلّقةً ولا تمسّ أجراً — ونصُّ قراره: «ولا
      تحوَّل إلى مكافأةٍ إلا بأمرٍ منّي».
    */
    const bonus = round3(record.bonus ?? 0);
    if (bonus > 0 && record.bonusApproved) {
      bonuses = round3(bonuses + bonus);
      bonusLines.push({
        date: record.date,
        amount: bonus,
        reason: record.bonusReason ?? "",
      });
    }

    overtimeHours += record.overtimeHours || 0;
    restDayHours += record.restDayHours || 0;
    holidayHours += record.holidayHours || 0;

    if (record.status === "إجازة مرضية") {
      sickCounter++;
      sickDays++;
      const rate = sickLeaveRate(sickCounter, settings);
      sickDeduction = round3(sickDeduction + day * (1 - rate));
      paidDays++;
      continue;
    }

    if (isUnpaid(record.status)) {
      absentDays++;
      continue;
    }

    if (PAID_FULL.includes(record.status) || record.status === "غياب بعذر") {
      paidDays++;
    }
  }

  if (
    settings.maxOvertimeDaily > 0 &&
    sorted.some((r) => (r.overtimeHours || 0) > settings.maxOvertimeDaily)
  ) {
    warnings.push(
      `يوم أو أكثر تجاوز حد الإضافي اليومي (${settings.maxOvertimeDaily} ساعة)`
    );
  }

  const yearTotal = (input.yearOvertimeHours ?? 0) + overtimeHours;
  if (settings.maxOvertimeYearly > 0 && yearTotal > settings.maxOvertimeYearly) {
    warnings.push(
      `إجمالي الإضافي السنوي ${yearTotal} ساعة يتجاوز الحد (${settings.maxOvertimeYearly})`
    );
  }

  // الشهري يُصرف كاملاً ويُخصم منه الغياب؛ اليومي يُبنى من أيام الحضور
  const basic =
    employee.wageType === "شهري"
      ? round3(employee.basicWage)
      : round3(day * paidDays);

  const absenceDeduction =
    employee.wageType === "شهري" ? round3(day * absentDays) : 0;

  const allowances = totalAllowances(employee);
  const overtimePay = round3(overtimeHours * hour * settings.overtimeRate);
  const restDayPay = round3(restDayHours * hour * settings.restDayRate);
  const holidayPay = round3(holidayHours * hour * settings.holidayRate);

  const gross = round3(
    basic + allowances + overtimePay + restDayPay + holidayPay + bonuses
  );

  /*
    ووعاءُ التأمين لا يَشمل المكافأة.
    فالتأمينُ على الأجر المتعاقَد عليه، والمكافأةُ تقديرٌ على إحسانٍ
    في يومٍ بعينه. ولو دخلت الوعاءَ لزاد خصمُ التأمين من أجر من
    أُحسن إليه — فتصير المكافأةُ عقوبةً على الإحسان، ويخرج منها
    جزءٌ من يد صاحبها.
  */
  const insuranceBase = round3(gross - bonuses);
  const insurable = settings.socialInsuranceCeiling
    ? Math.min(insuranceBase, settings.socialInsuranceCeiling)
    : insuranceBase;
  /* الاشتراك لا الجنسية: صاحب المكافأة كويتيٌّ ولا يُخصم منه */
  const subscribed = employee.insured ?? employee.isKuwaiti;
  const socialInsurance =
    settings.socialInsuranceEnabled && subscribed
      ? round3((insurable * settings.socialInsuranceEmployee) / 100)
      : 0;

  const otherDeductions = round3(input.otherDeductions ?? 0);
  const advanceDeduction = round3(input.advanceDeduction ?? 0);
  const totalDeductions = round3(
    absenceDeduction +
      sickDeduction +
      socialInsurance +
      otherDeductions +
      advanceDeduction +
      penalties
  );

  /*
    حدُّ القانون على الشهر: أجرُ خمسة أيام. ويُنبَّه ولا يُمنع — فالمنع
    يُخفي الواقعة ولا يحلّها، والتنبيه يُبقي القرار لصاحبه.
  */
  if (penalties > round3(day * PENALTY_MAX_DAYS)) {
    warnings.push(
      `الجزاءات (${penalties}) تتجاوز حدّ الشهر — أجر ${PENALTY_MAX_DAYS} أيام (${round3(
        day * PENALTY_MAX_DAYS
      )})`
    );
  }

  if (
    settings.maxDeductionPercent > 0 &&
    otherDeductions > (gross * settings.maxDeductionPercent) / 100
  ) {
    warnings.push(
      `الخصومات الأخرى تتجاوز ${settings.maxDeductionPercent}% من الأجر`
    );
  }

  return {
    employeeId: employee.id,
    employeeName: employee.name,
    wageType: employee.wageType,
    department: employee.department,
    project: employee.project,
    paidDays,
    absentDays,
    sickDays,
    sickDeduction,
    basic,
    allowances,
    overtimeHours,
    overtimePay,
    restDayHours,
    restDayPay,
    holidayHours,
    holidayPay,
    gross,
    absenceDeduction,
    otherDeductions,
    advanceDeduction,
    penalties,
    penaltyLines,
    bonuses,
    bonusLines,
    socialInsurance,
    totalDeductions,
    net: round3(gross - totalDeductions),
    warnings,
  };
}

/** نسبة أجر اليوم المرضي بحسب ترتيبه في السنة */
export function sickLeaveRate(
  dayNumber: number,
  settings: PayrollSettings
): number {
  let remaining = dayNumber;
  for (const tier of settings.sickLeaveTiers) {
    if (remaining <= tier.days) return tier.rate;
    remaining -= tier.days;
  }
  return 0;
}

/* ------------------------------------------------------------------ */
/* مكافأة نهاية الخدمة                                                 */
/* ------------------------------------------------------------------ */

export type EndOfServiceResult = {
  years: number;
  months: number;
  days: number;
  totalYears: number;
  daysEarned: number;
  amount: number;
  capped: boolean;
  note: string;
};

/**
 * مكافأة نهاية الخدمة للراتب الشهري:
 * أيام عن كل سنة في السنوات الأولى، ثم أيام أكثر لما بعدها، بحد أقصى.
 */
export function endOfService(
  employee: Employee,
  settings: PayrollSettings,
  asOf: string
): EndOfServiceResult {
  const start = new Date(employee.hireDate);
  const end = new Date(employee.endDate || asOf);
  const empty: EndOfServiceResult = {
    years: 0,
    months: 0,
    days: 0,
    totalYears: 0,
    daysEarned: 0,
    amount: 0,
    capped: false,
    note: "تاريخ التعيين غير صحيح",
  };
  if (!employee.hireDate || Number.isNaN(start.getTime())) return empty;
  if (end < start) return { ...empty, note: "تاريخ الانتهاء قبل التعيين" };

  const msPerDay = 86_400_000;
  const totalDays = Math.floor((end.getTime() - start.getTime()) / msPerDay);
  const totalYears = totalDays / 365.25;

  const years = Math.floor(totalYears);
  const months = Math.floor((totalYears - years) * 12);
  const days = Math.max(
    0,
    totalDays - Math.floor(years * 365.25) - Math.floor(months * 30.44)
  );

  const first = Math.min(totalYears, settings.eosFirstYears);
  const after = Math.max(0, totalYears - settings.eosFirstYears);
  const daysEarned = round3(
    first * settings.eosDaysPerYearFirst + after * settings.eosDaysPerYearAfter
  );

  const day = dailyWage(employee, settings, settings.eosOnGrossWage);
  const monthlyEquivalent = round3(day * settings.monthDays);

  let amount = round3(daysEarned * day);
  const cap = round3(monthlyEquivalent * settings.eosCapMonths);
  const capped = cap > 0 && amount > cap;
  if (capped) amount = cap;

  return {
    years,
    months,
    days,
    totalYears: round3(totalYears),
    daysEarned,
    amount,
    capped,
    note: capped ? `بلغت الحد الأقصى (${settings.eosCapMonths} شهراً)` : "",
  };
}

/* ------------------------------------------------------------------ */
/* مسيّر الرواتب                                                       */
/* ------------------------------------------------------------------ */

export type PayrollStatus = "مسودة" | "معتمد" | "مرحّل";

export type PayrollRun = {
  id: string;
  /** yyyy-mm */
  month: string;
  fiscalYear: number;
  status: PayrollStatus;
  createdAt: string;
  createdBy: string;
  approvedAt: string;
  approvedBy: string;
  /** أرقام القيود الناتجة عن الترحيل */
  postedMovementIds: string[];
  lines: PayrollLine[];
  /** خصومات إضافية أُدخلت يدوياً: معرّف الموظف ← المبلغ */
  deductions: Record<string, number>;
  /** سداد السلف من رواتب هذا الشهر: معرّف الموظف ← المبلغ */
  advanceDeductions?: Record<string, number>;
  note: string;
};

export const monthLabel = (month: string): string => {
  const [year, m] = month.split("-");
  const names = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];
  return `${names[Number(m) - 1] ?? m} ${year}`;
};

export function payrollTotals(lines: PayrollLine[]) {
  const sum = (pick: (l: PayrollLine) => number) =>
    round3(lines.reduce((acc, l) => acc + pick(l), 0));
  return {
    basic: sum((l) => l.basic),
    allowances: sum((l) => l.allowances),
    overtime: sum((l) => l.overtimePay + l.restDayPay + l.holidayPay),
    gross: sum((l) => l.gross),
    deductions: sum((l) => l.totalDeductions),
    socialInsurance: sum((l) => l.socialInsurance),
    penalties: sum((l) => l.penalties),
    net: sum((l) => l.net),
    count: lines.length,
  };
}
