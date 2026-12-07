/**
 * التخزين والنسخ الاحتياطي
 *
 * البيانات في localStorage (متصفح واحد). هذا الملف يعزل ذلك خلف واجهة
 * واحدة ويتكفّل بترحيل البيانات القديمة، حتى يكون الانتقال لاحقاً إلى
 * قاعدة بيانات تغييراً في مكان واحد.
 */

import {
  APPROVAL_STATES,
  Account,
  ApprovalState,
  GENERATED_CHART,
  GENERATED_ITEMS,
  GENERATED_PAYMENTS,
  DueSplit,
  InstallmentSplit,
  ItemDefinition,
  Movement,
  OpeningBalances,
  contractPayments,
  PaymentMethod,
  YearOpening,
  fiscalYearOf,
  itemAccount,
  round3,
} from "./accounting";
import { ALL_PERMISSIONS, Permission, ROLES, RoleKey } from "./permissions";
import {
  DEFAULT_BASIS,
  isBasis,
  type EstimateBasis,
  type MaterialSupplier,
} from "./estimates";
import { AUDIT_LIMIT, AuditEntry } from "./audit";
import {
  ATTENDANCE_STATUSES,
  AttendanceDay,
  AttendanceStatus,
  Employee,
  PayrollRun,
  PayrollSettings,
  defaultPayrollSettings,
} from "./payroll";
import {
  CONTRACT_DEFAULTS,
  DEFAULT_CLAUSES,
  DEFAULT_NOTES,
  DEFAULT_OBLIGATIONS,
} from "./contract-template";
import {
  QUOTATION_DEFAULTS,
  QUOTATION_STATUSES,
  FREE_PLACES,
  type FreePlace,
  type FreeSection,
  Quotation,
  QuotationGroup,
  QuotationLine,
  QuotationStatus,
  PRICING_MODES,
  PricingMode,
  SCOPES,
  ScopeKey,
  WorkItem,
} from "./quotations";
import {
  CLOSURE_KINDS,
  type ClosureKind,
  type ContractClosure,
} from "./closure";
import {
  MINUTE_KINDS,
  MINUTE_PERIODS,
  type Minute,
  type MinuteKind,
  type MinutePeriod,
} from "./minutes";
import type { Party } from "./parties";
import {
  REVIEW_MAX,
  REVIEW_PERIODS,
  type WorkReview,
} from "./reviews";
import {
  PROBATION_DAYS,
  PROBATION_OUTCOMES,
  type ProbationOutcome,
} from "./probation";
import type { ThirdParty as ThirdPartyRow } from "./tripartite";
export type { ThirdParty } from "./tripartite";
import { SEED_WORK_ITEMS } from "./work-items-seed";
import { Invoice } from "./invoices";

export type CounterpartyType = "عميل" | "مقاول" | "مورّد";

export const COUNTERPARTY_TYPES: CounterpartyType[] = [
  "عميل",
  "مقاول",
  "مورّد",
];

/** الدفعات واردة من العميل، وصادرة إلى المقاول والمورّد */
export const isIncomingContract = (type: CounterpartyType): boolean =>
  type === "عميل";

/**
 * حالات المشروع.
 *
 * وكانت تُكتب «نشط» عند الإنشاء ثم لا تُمسّ — إذ لم يكن للمشروع تعديلٌ
 * أصلاً. فبقيت المشاريع المُسلَّمة نشطةً في الدفاتر، تُنبَّه على تأمين
 * موقعٍ لا عمل فيه، وتدخل في الحساب وقد انقضت.
 */
export const PROJECT_STATUSES = ["نشط", "مكتمل", "متوقّف", "ملغي"] as const;

export type Project = {
  id: string;
  name: string;
  /** قيمة العقد مع صاحب المشروع */
  budget: number;
  /** تاريخ بدء التنفيذ */
  startDate: string;
  status: string;
  /** تاريخ التسليم — يُكتب عند الإقفال، فيُعرف متى انقضى لا أنه انقضى */
  endDate?: string;

  /* --------------------------------------------------------------
   * تأمين الموقع على العاملين.
   *
   * لكل مشروعٍ وثيقةُ تأمينٍ على من يعمل فيه، لها مدّةٌ تنتهي. وانتهاؤها
   * وهم يعملون مسؤوليةٌ على الشركة، ولا يُعرف إلا بالسؤال — فيُسجَّل هنا
   * ويُنبَّه إليه قبل انقضائه بمدّةٍ تكفي للتجديد.
   * -------------------------------------------------------------- */

  /** شركة التأمين */
  insurer?: string;
  /** رقم الوثيقة كما في المستند */
  policyNumber?: string;
  /** yyyy-mm-dd */
  insuranceStart?: string;
  /** yyyy-mm-dd — عليه يقوم التنبيه */
  insuranceEnd?: string;
  /** قسط التأمين */
  insuranceValue?: number;
  insuranceNote?: string;

  /**
   * حصصُ المدعوم وسحوباتُه.
   *
   * وموضعُها المشروعُ لا العقد: الحصّةُ للقسيمة لا لعقدٍ بعينه، وقد
   * يكون للقسيمة عقدٌ وملاحقُ وعقودُ مورّدين — والحصّةُ واحدة.
   */
  subsidy?: SubsidyLine[];
  subsidyDraws?: SubsidyDraw[];
};

/**
 * دفعة عقد.
 *
 * الاعتماد والدفع أمران منفصلان: المهندس يعتمد إنجاز المرحلة فتصير الدفعة
 * مستحقة، ثم يصرفها المحاسب. حالة الدفع الفعلية تُحسب من القيود المرتبطة
 * لا من هذا الحقل.
 */
export type Installment = {
  number: number;
  value: string;
  /** شرط الاستحقاق كما في العقد */
  condition: string;
  /** حالة الدفع المسجّلة يدوياً */
  status: string;

  /**
   * من يدفع هذه الدفعة — «الشركة» أو «الطرف الثالث».
   *
   * وفارغٌ يعني الشركة: فعقودُها كُتبت قبل هذا الباب، ولو كان الفارغُ
   * مجهولاً لصارت كلُّها تسأل عن دافع. وتفصيلُه في lib/tripartite.ts.
   */
  payer?: string;

  /**
   * ما سُدِّد من هذه الدفعة من خارج حسابات الشركة.
   *
   * كدعم الدولة للتكييف والألمنيوم: تدفعه الجهة الحكومية للمورّد
   * مباشرةً عن العميل، فلا يدخل حساب الشركة ولا يخرج منه — ولا قيد
   * له في الدفاتر بحال. وإنما يُكتب هنا لئلا يظهر العقد وكأن قيمته
   * لم تُسدَّد، وهو قد سُدّد.
   *
   * ولا يُخلط بالمدفوع: المدفوع محسوبٌ من القيود، وهذا خارجها.
   */
  externalPaid?: string;
  /** من أين جاء ذلك السداد — «دعم الدولة للتكييف، دُفع لليوسفي» */
  externalNote?: string;

  /**
   * خصمٌ على الدفعة يقرّره المهندس مع اعتماده الإنجاز.
   *
   * فالمرحلة قد تُنجَز ويُشهد بإنجازها، وفيها تقصيرٌ أو تأخير يستوجب
   * خصماً. فيُعتمد الإنجاز ويُكتب الخصم وسببه معاً، ثم تُقرّه الإدارة
   * وهي تراه — لا أن يُقرَّ الإنجاز أولاً ثم يُتذكّر الخصم بعد الصرف.
   *
   * والمستحق للصرف = قيمة الدفعة ناقص الخصم. وقيمة العقد لا تتغيّر:
   * الخصم جزاءٌ على التنفيذ، لا تعديلٌ للعقد.
   */
  deduction?: string;
  /** سببه — يُطالَب به، فخصمٌ بلا سببٍ لا يُدافَع عنه */
  deductionReason?: string;
  /** هل اعتُمد إنجاز المرحلة؟ */
  approved: boolean;
  /** اسم من اعتمدها */
  approvedBy: string;
  /** ISO datetime */
  approvedAt: string;
  /** ملاحظة المهندس عند الاعتماد */
  approvalNote: string;

  /**
   * الموافقة الثانية — قرار مجلس الإدارة في ١٢ سبتمبر ٢٠٢٦.
   *
   * اعتماد المهندس شهادةٌ فنية بأن العمل أُنجز، ولا تكفي وحدها لتصير
   * الدفعة مستحقة: يقرّها بعده المدير العام أو صاحب الشركة أو المدير
   * العام المالي والإداري. فمن يعاين الموقع غير من يلتزم بالمال.
   */
  confirmed: boolean;
  confirmedBy: string;
  confirmedAt: string;
  confirmNote: string;

  /**
   * متى استُحقّت هذه الدفعة — yyyy-mm-dd.
   *
   * وبها وحدها يُقاس التأخير. وتواريخُ الاعتماد والإقرار لا تصلح لذلك:
   * هي تواريخُ **إدخال** لا تواريخُ عمل. والدليلُ في دفاتر الشركة:
   * الدفعةُ الأولى من العقد ٦٠٠١ أُقرّت في ٢٠ سبتمبر ٢٠٢٦ ومالُها
   * وصل في ٣٠ سبتمبر ٢٠٢٥ — سنةً قبلها. فمن قاس بها أخرج تأخيراً
   * مقلوباً، يُخاصم به عميلاً وهو دافعٌ قبل موعده.
   *
   * وتُكتب تلقائيّاً يومَ يعتمد المهندسُ المرحلة — فذاك يومُ تمامها
   * وطلبِ مالها — وتبقى قابلةً للتعديل بيد الإدارة: فقد يُعتمد متأخّراً
   * عن تمام العمل، والعبرةُ بالواقع لا بموعد الإدخال.
   */
  dueDate?: string;

  /**
   * التاريخُ المتوقَّعُ لإنجاز المرحلة — yyyy-mm-dd، واختياريّ.
   *
   * وهو **غير تاريخ الاستحقاق**: ذاك يومٌ وقع فيه الاستحقاقُ فعلاً
   * وبه يُقاس تأخّرُ السداد، وهذا يومٌ يُتوقَّع ولم يأتِ بعد. وبه
   * تُتابَع الأعمالُ قبل أن تتعثّر لا بعد أن تعثّرت:
   *
   *   • قَرُب الموعدُ ولم تُعتمد المرحلة — فيُنبَّه المهندسُ ليعاين.
   *   • مضى الموعدُ ولم تُعتمد — فالعملُ متأخّرٌ عن المتوقَّع.
   *   • ولا شيءَ يُقال عمّا لم يُكتب له موعد — فالسكوتُ لا يُقاس به.
   *
   * ولا يُولَّد من مدّة العقد: مدّةُ العقد للعقد كلِّه، وتوزيعُها على
   * مراحله تخمينٌ يُنبّه على غير علم. فمن أراد التنبيه كتب الموعد.
   */
  expectedDate?: string;

  /**
   * أوقِف العملُ في هذه المرحلة.
   *
   * ويُكتب سببُه. فالمرحلةُ قد تتوقّف لا بتقصير: انتظارُ مدعومٍ، أو
   * ترخيصٍ، أو دفعةٍ من العميل. وما لم يُكتب أنه موقوفٌ عُدّ متأخّراً
   * ونُبّه عليه كلَّ يومٍ بلا فائدة — وتنبيهٌ يُكرَّر بلا عملٍ يُهمَل
   * ثم يُهمل معه الصادق.
   */
  stalled?: boolean;
  stalledReason?: string;
  stalledAt?: string;

  /* --------------------------------------------------------------
   * تمثيل جدول «الأعمال والبنود المتفق عليها» كما في العقد المبرم.
   *
   * الجدول ستة أعمدة: م · المرحلة · البند · وصف البند · المواد ·
   * الدفعة المستحقة. والمرحلة الواحدة تضم عدة بنود تُدمج خلاياها
   * رأسياً، وقد تضم أكثر من دفعة — فالدفعة مجموعةُ صفوفٍ لا صفّاً.
   *
   * الحقول اختيارية: العقود المسجّلة قبل هذا التمثيل تبقى كما هي،
   * ويُطبع وصفها من condition.
   * -------------------------------------------------------------- */

  /**
   * رقم الصفّ في عمود «م» بالعقد المبرم. الدفعات المتتالية التي تحمل
   * الرقم نفسه صفٌّ واحد في المطبوعة تُدمج خلية «م» فيها — فمرحلة
   * التشطيب رقمها 9 وفيها تسع دفعات.
   */
  no?: number;
  /** اسم المرحلة — يُدمج رأسياً على كل دفعات المرحلة */
  stage?: string;
  /** عمود المواد: على مَن توريدها */
  materials?: string;
  /** صفوف هذه الدفعة: البند ووصفه */
  rows?: { item: string; description: string }[];
  /**
   * صفّ توثيقي لا دفعة — كصفّ «عقد التراخيص والمخططات (4000-)» الذي
   * يوثّق خصماً مطبَّقاً سلفاً على القيمة الإجمالية. يُطبع في الجدول
   * ولا يدخل قيمة العقد ولا دورة الاعتماد.
   */
  informational?: boolean;
  /** سطر عريض يلي المرحلة: «الانتهاء من الهيكل الأسود» */
  banner?: string;
};

/** الدفعة القابلة للصرف — التوثيقية ليست منها */
export const isPayableInstallment = (i: Installment): boolean =>
  i.informational !== true;

/** قيمة الدفعة كما في العقد */
export const installmentValue = (i: Installment): number =>
  round3(Number(i.value) || 0);

/** خصم المهندس على الدفعة — صفرٌ إن لم يكن */
export const installmentDeduction = (i: Installment): number =>
  round3(Number(i.deduction) || 0);

/**
 * المستحق للصرف: قيمة الدفعة ناقص خصم المهندس.
 *
 * وهو ما يُقاس به المدفوع والمتبقي — لا القيمة وحدها، وإلا ظهرت
 * الدفعة ناقصةً أبداً وقد استوفى المقاول حقّه بعد الخصم.
 */
export const installmentNet = (i: Installment): number =>
  round3(installmentValue(i) - installmentDeduction(i));

/** الدفعة مستحقة متى اعتمد المهندس إنجازها وأقرّتها الإدارة */
export const isInstallmentDue = (installment: Installment): boolean =>
  installment.approved && installment.confirmed;

/**
 * حالُ العقد مالياً: هل بقي فيه شيء؟
 *
 * لم يكن للعقد حالٌ قطّ. المشروع له حال (نشط · مكتمل · متوقّف · ملغي)،
 * والعقد يُكتب فيبقى معروضاً في الشاشة أبداً — وشاشةُ العقود لا تُرشّح
 * إلا بالمشروع. فلمّا بلغت العقود سبعةً وأربعين، صار المنتهي يُزاحم
 * الجاري ويضيع بينهما ما يحتاج متابعة. وسأل صاحب الشركة: «كيف أقفل
 * عقد ٢٠٠٢؟» وقد أُقفل — ولم يكن في الشاشة ما يقول ذلك.
 *
 * والمدار على المال لا على الحقل: لا يُحفظ شيء، بل يُحسب في كل عرض من
 * الدفعات والقيود المرتبطة. فلا هجرةَ بيانات، ولا حقلٌ يُكتب ولا يُقرأ.
 *
 * والقاعدة: المستحقّ = مجموع الدفعات ناقص الخصوم، والباقي = المستحقّ
 * ناقص المدفوع. فإن لم يبقَ شيءٌ فقد انتهى.
 *
 * وثلاثُ دقائق فيها:
 *
 *   • **لا يُشترط الاعتماد.** عقدا عبدالعزيز العمر (٥٠٠٥ · ٥٠٠٦) أُقفلا
 *     بالتراضي فأُسقط الباقي **بلا اعتماد إنجازٍ لم يقع** — وهما أوثقُ
 *     ما أُقفل في الدفاتر. فلو شُرط الاعتماد بقيا مفتوحَين أبداً.
 *
 *   • **والخلوّ ليس انتهاءً.** ثلاثةُ عقود في الدفاتر (٦٠٠٢ · ٦٠٠٥ ·
 *     ٥٠١٠) قيمتُها صفرٌ ولا دفعةَ فيها — فُتحت ولم تُكتب. ولو قيست
 *     بالباقي لظهرت منتهيةً وهي لم تبدأ. فيُشترط جدولٌ له قيمة.
 *
 *   • **والجدولُ الناقص لا يُحكم به.** إن لم يبلغ مجموعُ الدفعات قيمةَ
 *     العقد فالجدول لم يُستوفَ، فلا يُقال «انتهى» عن عقدٍ بقيت قيمتُه
 *     خارج دفعاته. وهذا لا يمنع عقداً اليوم — فحِستها كلَّها فوجدت
 *     الجدول مساوياً للقيمة في السبعة والأربعين — وإنما يحرس الغد.
 *
 * ويبقى فرقٌ لا يُطوى: أن يُدفع العقد كلُّه وفيه دفعاتٌ لم يشهد المهندس
 * بإنجازها. فذاك هو ما وُضعت دورةُ الاعتماد له، فيُعدّ ويُقال.
 */
export type ContractSettlement = {
  /** مجموع قيم الدفعات القابلة للصرف */
  valued: number;
  /** مجموع خصوم المهندس والإقفال */
  writtenOff: number;
  /** المستحقّ: القيمة ناقص الخصوم */
  net: number;
  /** ما دُفع فعلاً — أو ما قُبض إن كان عقد عميل */
  paid: number;
  /** الباقي: المستحقّ ناقص المدفوع، ويكون سالباً إن زاد المدفوع */
  remaining: number;
  /** لم يبقَ فيه شيء */
  settled: boolean;
  /** جدولُه لم يُكتب: لا قيمةَ ولا دفعة */
  unwritten: boolean;
  /** دفعاتٌ دخلها مالٌ ولم يشهد المهندس بإنجازها */
  paidUnapproved: number;
};

export function contractSettlement(
  movements: Movement[],
  contract: Contractor
): ContractSettlement {
  const payable = (contract.installments ?? []).filter(isPayableInstallment);
  const valued = round3(
    payable.reduce((sum, i) => sum + installmentValue(i), 0)
  );
  const writtenOff = round3(
    payable.reduce((sum, i) => sum + installmentDeduction(i), 0)
  );
  const net = round3(valued - writtenOff);

  const payments = contractPayments(movements, contract.contractNumber);
  const paid = payments.total;
  const remaining = round3(net - paid);

  /* الجدول يُستوفى متى بلغ قيمةَ العقد — والمقارنة بالفلس لا بالدينار */
  const covers = valued > 0 && round3(valued - contract.contractValue) >= -0.001;

  const paidUnapproved = payable.filter(
    (i) => !i.approved && (payments.byInstallment.get(i.number) ?? 0) > 0
  ).length;

  return {
    valued,
    writtenOff,
    net,
    paid,
    remaining,
    settled: covers && remaining <= 0,
    unwritten: payable.length === 0 || valued <= 0,
    paidUnapproved,
  };
}

/** بند فني أو التزام في العقد — عنوان ونص */
export type ContractClause = {
  id: string;
  title: string;
  body: string;
};

/**
 * عقد مقاول.
 *
 * الحقول الأولى هي ما كان في النظام منذ البداية. ما بعدها أُضيف من
 * العقود الورقية المبرمة ليصبح العقد قابلاً للطباعة كمستند رسمي.
 */
export type Contractor = {
  id: string;
  name: string;
  specialty: string;
  phone: string;
  project: string;
  contractNumber: string;
  contractType: string;

  /**
   * إنهاءُ العقد — إنجازاً أو تراضياً أو فسخاً.
   *
   * وحالُ العقد كان مشتقّاً من دفعاته: «مُنتهٍ مالياً» إن لم يبقَ
   * مستحقّ. وذاك يصلح للقراءة ولا يصلح للإنهاء — فعقدٌ فُسخ بعد نصفه
   * ليس «مُنتهياً» ولا «جارياً»، وعقدٌ أُنهي بالتراضي على أقلَّ من
   * قيمته لا يُعرف من حسابه أنه أُنهي.
   *
   * فالمثبَتُ يَسبق المشتقّ: إن كُتب هنا إنهاءٌ فهو الحال.
   */
  closure?: ContractClosure;
  workType: string;
  contractValue: number;
  installmentsCount: number;
  installments: Installment[];

  /**
   * مع مَن هذا العقد.
   *
   * «عميل»  = الشركة تنفّذ له ويدفع هو — الدفعات واردة.
   * «مقاول» = يبيع مصنعية: حفر، حدادة، صحي، مساح — الدفعات صادرة.
   * «مورّد» = يورّد ويركّب بضاعته: طابوق، خرسانة، ألومنيوم، تكييف،
   *           مسبح — صادرة أيضاً، لكن التزاماته توريد ومواصفات وضمان
   *           بضاعة لا أصول صنعة، فيُفصل عن المقاول ليُقاس كلٌّ بمعياره.
   *
   * والشركة هي الطرف الأول في الثلاثة.
   */
  counterpartyType: CounterpartyType;
  /** «عقد» أو «ملحق عقد» — الملحق يشير إلى عقد أصلي */
  documentType: string;
  /** رقم العقد الأصلي إن كان هذا ملحقاً */
  parentContractNumber: string;
  /** تاريخ تحرير العقد */
  contractDate: string;

  /**
   * الطرفُ الثالث — اختياريٌّ، وأكثرُ العقود طرفان.
   *
   * ووُجد من واقعٍ قائم: عقدُ نصفِ تشطيبٍ ينفّذه مقاولٌ، تدفع الشركةُ
   * منه جزءاً ويدفع المالكُ الباقيَ مباشرةً إلى المقاول. وما يدفعه
   * المالكُ لا يمرّ بحساب الشركة فلا قيدَ له، فيُفصل عن التزامها.
   *
   * وغيابُه هو الأصل: فلا يُلزم عقداً ثنائيّاً بخانةٍ تُملأ.
   */
  thirdParty?: ThirdPartyRow;

  /**
   * ملاحظةٌ على مدّة العقد، تُطبع معها.
   *
   * فمدّةٌ قد تكون معلومةً لجزءٍ من العمل ومجهولةً لباقيه: «نصفُ
   * التشطيب في كذا، والباقي يُستكمل بعد المساح». ولو كُتبت مدّةً
   * واحدةً لكانت دعوى غرامةٍ على تأخيرٍ لم يُتَّفق على مدّته.
   */
  durationNote?: string;

  /**
   * مدّةٌ مفتوحةٌ لا تُحسب بتقويم.
   *
   * فمن العقود ما مدّتُه مشروطةٌ بغير الطرفين: ملحقُ عقد الرخام ٤٠٠٧/١
   * مدّتُه «٦٠ يومَ عمل» لا متّصلة — تجري حين يكون الحمّامُ جاهزاً
   * للتركيب وتتوقّف حين لا يكون، والجاهزيةُ على استشاري المالك لا على
   * الشركة ولا على المورّد.
   *
   * وكان النظامُ يحسب في مثلها تاريخَ انتهاءٍ من التقويم، فيعدّ المورّدَ
   * متأخّراً ثلاثةَ أشهرٍ ويعرض عليه شرطاً جزائيّاً لم يستحقّ. ورقمٌ
   * كهذا يُقرأ ويُطالَب به — أو يُهمَل فيُهمَل معه الصادق.
   *
   * فمن أعلن المدّةَ مفتوحةً صار العقدُ «غير معروف المدّة»، ولزمه أن
   * يكتب في ملاحظة المدّة سببَها ومن يملك جاهزيةَ الموقع.
   */
  durationOpen: boolean;

  /* بيانات الطرف الثاني كما تُكتب في العقد */
  civilId: string;
  passportNumber: string;
  nationality: string;
  address: string;

  /* موقع العمل */
  plot: string;
  block: string;
  area: string;
  licenseNumber: string;
  /** وصف المبنى: نصف سرداب + أرضي + أول + سطح */
  buildingDescription: string;

  /* الشروط الرقمية */
  durationDays: number;
  /**
   * تاريخ الانتهاء المتوقَّع — يُكتب بيد من يعرف الموقع.
   *
   * العقود تحسب مدتها بأيام العمل وتستثني العطل والظروف القاهرة،
   * والنظام لا يعرفها فيحسب بالتقويم. فهذا الحقل يعلو على حسابه.
   */
  expectedEndDate?: string;
  delayPenaltyPerDay: number;
  maxPenaltyPercent: number;
  terminationAfterDays: number;
  warrantyYears: number;

  /**
   * على مَن تقع وثيقة تأمين الموقع في هذا العقد.
   *
   * قاعدة الشركة: لا تُؤمّن على مشروعٍ إلا إن كان التنفيذ بعمّالها.
   * والتنفيذ كلُّه بمقاولين، فالوثيقة على المنفّذ.
   *
   * وثلاثة أحوال لا رابع:
   *
   *   • **«المقاول»** — العقد ينصّ على ذلك صراحةً، فليس على الشركة شيء
   *     ولها ما تُبرز به.
   *
   *   • **«لا تلزم»** — قرارُ الإدارة بأن هذا العمل لا يحتاج وثيقةً وإن
   *     لم ينصّ عقدُه: عملٌ يسير، أو توريدٌ بلا عمالة في الموقع، أو مدّةٌ
   *     لا تُذكر. وهو حكمٌ لا نصٌّ — فيُطالَب بسببه، كما يُطالَب كلُّ
   *     إسقاطٍ في هذا النظام.
   *
   *   • **غيرُ محدَّد** — فالوثيقة على الشركة، ويُنبَّه عليها.
   *
   * وفرقُ النصّ عن تحمُّل المسؤولية عمليٌّ لا لفظي: «يتحمّل مسؤولية
   * إصابات عماله» تعني أن تَرجع عليه، و«له وثيقة» تعني أن مؤمِّناً يدفع.
   * فإن أُصيب عاملُه ولا وثيقةَ له ولا مال، رجع الأمر إلى الشركة بوصفها
   * المقاول الرئيسي، وبقي لها حقُّ الرجوع عليه وهو معسر.
   *
   * ولا معنى لهذا كلِّه في عقد العميل: ذاك من يدفع لنا، لا من ينفّذ.
   */
  insuranceDuty?: "المقاول" | "لا تلزم";

  /** سببُ الإعفاء — يُطالَب به مع «لا تلزم» وحدها، فالنصُّ يُغني عن بيان */
  insuranceNote?: string;

  /** التمهيد */
  preamble: string;
  /** البنود الفنية: الشدة الخشبية، الصب، التسليح، البناء… */
  clauses: ContractClause[];
  /**
   * التزاماتُ الطرف الأول — الشركة.
   *
   * وكان في العقد قائمةٌ واحدةٌ تُطبع التزاماتٍ على الطرف الثاني وحدَه،
   * فمن أراد أن يُثبت ما على الشركة كتبه في الملاحظات — وهو موضعٌ لا
   * يليق ببندٍ يُحتجّ به. وقع ذلك في عقد ٩٠٠٢: «يلتزم الطرف الأول
   * بتوريد المواد اللازمة لأعمال المباني» مكتوبٌ في ملاحظاته.
   *
   * وطلبته م. ميس فخرالدين في ٢ ديسمبر ٢٠٢٦ وهي تُدخل عقوداً جديدة:
   * «لا توجد التزاماتٌ للطرف الأول، إنّما للطرف الثاني فقط».
   */
  firstPartyObligations: string[];
  /** التزاماتُ الطرف الثاني والمواصفات الفنية المرقّمة */
  obligations: string[];
  /**
   * البنودُ المعدَّلة — للملحق وحدَه.
   *
   * بُني نموذجُ الملحق على أنّه يزيد مالاً: فأُغلقت فيه البنودُ
   * والالتزاماتُ والمدّة، ولم يبقَ لشرطٍ معدَّلٍ موضعٌ إلّا
   * «الملاحظات» — وهي سطرٌ واحدٌ لا يُرقَّم ولا يُطبع في بند.
   *
   * ثمّ جاء ملحقُ العقد ٤٠٠٧ (أرابكو، ٢٩ نوفمبر ٢٠٢٦) يغيّر شروطاً لا
   * مالاً وحدَه: سعرُ المتر من ٦ إلى ٧.٥، واستلامُ الأعمال بالتأكيس
   * والتربيع بدلاً من القدّة والخيط، وقصُّ زوايا الروشنات بـ٤٥ درجة،
   * وبندُ الكيل صار «بسعر السوق» بعد أن كان مثبَّتاً. فهذه بنودٌ
   * يُحتجّ بها يوم الخلاف، ومحلُّها بندٌ مطبوعٌ في ورقة الملحق.
   *
   * وهي للملحق وحدَه: العقدُ الأصل بنودُه بنودُه، لا «معدَّلة».
   */
  amendedTerms: string[];
  /**
   * تعديلاتُ بنود القالب — ما حُرِّر منها وما أُخفي.
   *
   * وبنودُ القالب كانت تُطبع ولا تُرى في النموذج: التمهيدُ الثابتُ
   * والختاميةُ الأربعةُ في عقد المقاول، و«أولاً» والمدّةُ والتزاماتُ
   * الشركة والختاميةُ الستّةُ في عقد العميل. فمن كان في عقده شرطٌ لا
   * يناسبه — ككفالةٍ لا تلزم في عقد توريد — لم يجد إلّا أن يطبع
   * الورقةَ ويشطب بالقلم.
   *
   * ولا تُخزَّن إلّا تعديلاتُه: صفٌّ لكلِّ بندٍ مسَّه، والباقي يُحلّ
   * من القالب في كلِّ طباعة. فعقدٌ لم يُمسّ بندُ مدّته يتبع رقمَ
   * المدّة إن غُيِّر، ومن حرَّر نصَّه جمّده بيده وعلم أنّه جمّده.
   */
  sheetClauses: SheetClauseEdit[];
  /** ملاحظات ختامية */
  notes: string;
};

/**
 * تعديلُ بندٍ من بنود القالب.
 *
 * والمفتاحُ ثابتٌ لا يتغيّر ما بقي البندُ يُطبع — فتغييرُه يفقد العقودَ
 * تعديلاتِها ويُرجعها إلى نصّ القالب بلا بيان.
 *
 * والفراغُ ليس تعديلاً: نصٌّ فارغٌ يعني «خُذ من القالب»، والإخفاءُ له
 * رايتُه وحدَه. فمن مسح نصَّ بندٍ أراد إخفاءَه، ولو حُسب الفراغُ نصّاً
 * لطُبع عنوانٌ بلا بند.
 */
export type SheetClauseEdit = {
  key: string;
  title: string;
  body: string;
  hidden: boolean;
};

/**
 * صنفُ مادةٍ في كتالوج المواد — بسعرِ وحدةٍ استرشاديٍّ وأسعارِ مورّديه.
 *
 * وكان الصنفُ اسماً وسعراً وحدَهما، يُقترح عند استلام المواد. ثمّ طُلب
 * منه ما هو أكبر: تقديرُ تكلفةِ دورٍ لم يُبنَ بعد (lib/estimates.ts).
 * فلا يكفي أن يُعرف سعرُ البايب — يلزم أن يُعرف كم بايباً يأخذ المترُ
 * المربّع، وفي أيِّ قسمٍ يُحسب، وبكم يبيعه كلُّ مورّدٍ من مورّديه.
 */
export type Material = {
  id: string;
  name: string;
  /** فارغ يعني بلا سعر معرّف — يُدخل يدوياً عند الاستلام */
  unitPrice: number | null;
  /** القسم: صحّي · كهرباء · إنارة · سويتشات وبلاكات · أطقم حمّام … */
  department: string;
  /** وحدةُ القياس — حبّة · متر · لفّة · كيس */
  unit: string;
  /** على أيِّ شيءٍ تُضرب الكمّيةُ المقترحة */
  basis: EstimateBasis;
  /** الكمّيةُ المقترحةُ لكلِّ وحدةٍ من الأساس */
  perUnit: number;
  /** أسعارُ المورّدين — فالمادةُ الواحدةُ بأسعارٍ عدّة */
  suppliers: MaterialSupplier[];
  note: string;
};

/** سجلّ استلام مواد في موقع مشروع — تتبّع عيني لا قيد محاسبي */
export type MaterialReceipt = {
  id: string;
  date: string;
  fiscalYear: number;
  project: string;
  material: string;
  quantity: number;
  unitPrice: number | null;
  receivedBy: string;
  note: string;
};

/**
 * حصّةُ المدعوم: مادةٌ خصّصتها الدولة لقسيمة العميل.
 *
 * والمدعومُ في الكويت كميّةٌ قبل أن يكون قيمة: «إسمنتٌ عدد ٢٠٠٠ كيس»،
 * «طابوقٌ أبيض»، «حديدٌ وخرسانة». فيُحفظ بالوجهين — فمن حفظ القيمةَ
 * وحدها لم يعرف كم بقي له من الأكياس، ومن حفظ الكميّةَ وحدها لم يعرف
 * ما أضافته الحصّةُ إلى قيمة العقد.
 *
 * ورسومُه تختلف بالعقد: في عقد العجمي «يقوم المالك بدفع رسوم المدعوم
 * للدولة»، وفي عقد بوعباس «تُسدَّد رسومُ المدعوم من قبل الشركة». فمن
 * لم يُثبت على من الرسوم طالَب بها من لا تلزمه، أو تركها على نفسه.
 */
export type SubsidyLine = {
  id: string;
  /** المادة — حديد · خرسانة · طابوق أسود · طابوق أبيض · إسمنت · تكييف · ألومنيوم */
  material: string;
  /** الكميّة المخصّصة — صفرٌ إن كانت الحصّةُ بالقيمة وحدها */
  quantity: number;
  /** وحدتُها — كيس · متر مكعّب · طن · وحدة */
  unit: string;
  /** قيمتُها كما في جدول المدعوم */
  value: number;
  /** على من رسومُ المدعوم — «الشركة» أو «المالك»، وفراغٌ إن لم يُثبت */
  feesOn?: string;
  note?: string;
};

/**
 * سحبٌ من الحصّة — ما أُخذ من الدولة أو استُعمل في الموقع.
 *
 * ويُسجَّل هنا لا في استلام المواد: فالاستلامُ تتبّعٌ عينيٌّ لكلّ ما
 * يدخل الموقع مدعوماً وغيرَه، والسحبُ خصمٌ من حصّةٍ لها سقف. ولو
 * حُسب من الاثنين لحُسب مرّتين ما دخل الموقع وقُيّد.
 *
 * ويُشار إلى سنده: رقمُ إذن الصرف من التموين، ورقمُ القيد إن كان له
 * قيدٌ في الدفاتر — فسحبٌ بلا سندٍ لا يُدافَع عنه عند المراجعة.
 */
export type SubsidyDraw = {
  id: string;
  /** الحصّةُ المسحوب منها */
  lineId: string;
  /** yyyy-mm-dd */
  date: string;
  quantity: number;
  value: number;
  /** رقم إذن الصرف المدعوم */
  permit?: string;
  /** رقمُ القيد في الدفاتر إن كان له قيد */
  entryNo?: string;
  note?: string;
};

/**
 * طلبُ عملٍ يُوجَّه إلى موظّفٍ بعينه فيراه عند ولوجه.
 *
 * وكانت التنبيهاتُ كلُّها مشتقّةً من الدفاتر: «حركةٌ تنتظر اعتماداً»،
 * «مضى على النسخة كذا». ولم يكن لصاحب الشركة بابٌ يقول به لموظّفٍ
 * بعينه: «افعل هذا» — فكان يُقال بالهاتف فيُنسى، ولا يبقى منه أثرٌ
 * يُراجع: من طلب، ومتى، وهل أُنجز.
 *
 * ولا يُحذف عند الإنجاز: تُختم الرسالةُ بحالتها ويبقى أثرُها. فمن
 * أنجز يُعرف أنه أنجز ومتى، ومن تُرك طلبُه شهراً يُعرف ذلك أيضاً.
 */
export type Message = {
  id: string;
  /** من أرسل — بالاسم كما في سجل التدقيق، فالحسابُ يُحذف والأثرُ يبقى */
  fromName: string;
  /** إلى من: المعرّفُ للترشيح، والاسمُ للعرض ولو زال الحساب */
  toUser: string;
  toName: string;
  body: string;
  /** الشاشةُ التي يُنجَز فيها الطلب — يُنقل إليها بضغطة */
  page: string;
  /** ما يُشار إليه: رقمُ قيدٍ أو عقدٍ أو مشروع */
  about: string;
  state: MessageState;
  /** ISO datetime */
  createdAt: string;
  readAt: string;
  doneAt: string;
  /** ملاحظةُ المنجِز — «أُنجز» بلا بيانٍ لا يُراجَع */
  doneNote: string;
};

export type MessageState = "جديدة" | "قُرئت" | "أُنجزت";

export const MESSAGE_STATES: MessageState[] = ["جديدة", "قُرئت", "أُنجزت"];

/** بيانات الشركة — تظهر في ترويسة كل مطبوعة وسند */
export type CompanyProfile = {
  name: string;
  nameEn: string;
  /** الشعار كـ data URL، حتى يُطبع بلا اتصال بالشبكة */
  logo: string;
  address: string;
  phone: string;
  email: string;
  /** رقم السجل التجاري */
  crNumber: string;
  /**
   * الحركة التي لا يتجاوز مبلغها هذا الحد تُعتمد تلقائياً.
   *
   * صفر يعني أن كل حركة تحتاج اعتماداً. ورفعه إلى مئة مثلاً يوفّر على
   * المعتمِد التوقيع على بنزين بعشرة دنانير — فالتوقيع الذي يتكرّر خمسين
   * مرة في اليوم يصير عادةً بلا نظر، وتلك رقابة صورية.
   */
  approvalThreshold: number;
  /** كل كم يوم تُؤخذ نسخة احتياطية — قرار المجلس عشرة أيام */
  backupEveryDays: number;
};

/*
  الاسم المسجَّل للشركة، لا اسمٌ افتراضيٌّ من زمن التجربة.

  فهذه القيم تظهر على كل جهازٍ لا نسخة فيه — شاشة الدخول أول ما تظهر
  عليه — ورأى صاحب الشركة على هاتفه اسماً ليس اسم شركته.
*/
export const defaultCompany = (): CompanyProfile => ({
  name: "شركة طارق الأسد لتشييد المباني",
  nameEn: "Tariq Al-Assad building construction company",
  logo: "",
  address: "",
  phone: "",
  email: "",
  crNumber: "",
  approvalThreshold: 0,
  backupEveryDays: 10,
});

export type User = {
  id: string;
  name: string;
  /** الوظيفة كما تُكتب في الشركة */
  jobTitle: string;
  role: RoleKey;
  permissions: Permission[];
  /** تجزئة رقم الدخول — لا يُخزَّن الرقم نفسه أبداً */
  pinHash: string;
  /**
   * أُعيد تعيين رقمه، فيُجبَر على تغييره عند أول دخول.
   *
   * بدون هذا يبقى الرقم الذي كتبه المدير معروفاً له، فلا يكون رقم
   * المستخدم رقمه وحده.
   */
  mustChangePin: boolean;
  active: boolean;
  createdAt: string;
  /**
   * آخر دخول سابق — يُثبَّت عند الدخول قبل تحديثه، فتُعرض عليه أفعال
   * غيره التي جرت في غيابه. ISO datetime، وفارغ لمن لم يدخل بعد.
   */
  lastSeenAt: string;
};

/**
 * تجزئة رقم الدخول بـ SHA-256.
 *
 * هذا يمنع قراءة الرقم من التخزين، لكنه لا يجعل النظام آمناً: التحقق يجري
 * في المتصفح، ومن يفتح أدوات المطوّر يتجاوزه. الحماية الحقيقية تأتي مع
 * الخادم، وهذه البنية تنتقل إليه كما هي.
 */
export async function hashPin(pin: string): Promise<string> {
  const bytes = new TextEncoder().encode(`theyab:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * إقفال سنة مالية.
 *
 * السنة المقفلة لا تقبل إضافة حركة ولا تعديلها ولا حذفها، ولا تعديل
 * أرصدتها الافتتاحية — فأرقامها اعتُمدت وصدرت قوائمها. الإقفال قابل
 * للفتح بصلاحية، ويُسجَّل الفتح والإقفال في سجل التدقيق.
 */
export type YearLock = {
  closedAt: string;
  closedBy: string;
  note: string;
};

/** السنة ← بيانات إقفالها. غياب المفتاح يعني أنها مفتوحة */
export type YearLocks = Record<string, YearLock>;

export const isYearClosed = (locks: YearLocks, year: number): boolean =>
  Boolean(locks[String(year)]);

export type AppState = {
  movements: Movement[];
  projects: Project[];
  contractors: Contractor[];
  openingBalances: OpeningBalances;
  materials: Material[];
  materialReceipts: MaterialReceipt[];
  company: CompanyProfile;
  users: User[];
  audit: AuditEntry[];
  /** طلباتُ العمل — تُرشَّح صفّاً صفّاً على الخادم */
  messages: Message[];
  /** سجلُّ الأطراف: المقاولون والموردون والعملاء ببياناتهم وتخصّصاتهم */
  parties: Party[];
  /** تقاريرُ الاجتماعات — وصورُها في المخزن لا هنا */
  minutes: Minute[];
  yearLocks: YearLocks;
  /** البيانات الأساسية القابلة للتحرير — تبدأ من المولّدة من الإكسل */
  chart: Account[];
  items: ItemDefinition[];
  payments: PaymentMethod[];
  /** أسماء الدافعين والمستلمين */
  people: string[];
  /** نظام الرواتب */
  employees: Employee[];
  attendance: AttendanceDay[];
  payrollRuns: PayrollRun[];
  payrollSettings: PayrollSettings;
  /** كتالوج بنود الأعمال وعروض الأسعار المبنية عليه */
  workItems: WorkItem[];
  quotations: Quotation[];
  /** فواتير العملاء */
  invoices: Invoice[];
};

export const SCHEMA_VERSION = 12;

const KEYS = {
  movements: "movements",
  projects: "projects",
  contractors: "contractors",
  openingBalances: "openingBalances",
  materials: "materials",
  materialReceipts: "materialReceipts",
  company: "company",
  users: "users",
  audit: "auditLog",
  yearLocks: "yearLocks",
  chart: "chartOfAccounts",
  items: "itemMap",
  payments: "paymentMap",
  people: "people",
  employees: "employees",
  attendance: "attendance",
  payrollRuns: "payrollRuns",
  payrollSettings: "payrollSettings",
  workItems: "workItems",
  quotations: "quotations",
  invoices: "invoices",
};

/** الأشخاص الافتراضيون — منقولون من ورقة LISTS في الإكسل */
export const DEFAULT_PEOPLE = [
  "طارق الأسد",
  "محمد ششتري",
  "ذياب الخميس",
  "مصطفى الأنصاري",
  "م. عبدالعزيز",
  "سامي الأسد",
  "م. نوح",
  "البنك",
];

export const emptyState = (): AppState => ({
  movements: [],
  projects: [],
  contractors: [],
  openingBalances: {},
  materials: [],
  materialReceipts: [],
  company: defaultCompany(),
  users: [],
  audit: [],
  messages: [],
  parties: [],
  minutes: [],
  yearLocks: {},
  chart: GENERATED_CHART,
  items: GENERATED_ITEMS,
  payments: GENERATED_PAYMENTS,
  people: DEFAULT_PEOPLE,
  employees: [],
  attendance: [],
  payrollRuns: [],
  payrollSettings: defaultPayrollSettings(),
  workItems: SEED_WORK_ITEMS,
  quotations: [],
  invoices: [],
});

function migrateEmployee(raw: unknown): Employee {
  const e = (raw ?? {}) as Record<string, unknown>;
  const allowances = Array.isArray(e.allowances) ? e.allowances : [];
  return {
    id: str(e.id) || newId(),
    code: str(e.code),
    name: str(e.name),
    civilId: str(e.civilId),
    nationality: str(e.nationality),
    isKuwaiti: e.isKuwaiti === true,
    jobTitle: str(e.jobTitle),
    department: str(e.department, "إداري") || "إداري",
    project: str(e.project),
    hireDate: str(e.hireDate),
    endDate: str(e.endDate),
    wageType: e.wageType === "يومي" ? "يومي" : "شهري",
    basicWage: round3(Number(e.basicWage) || 0),
    registeredWage: round3(Number(e.registeredWage) || 0),
    payRegisteredInFull: e.payRegisteredInFull === true,
    monthlyRefund: round3(Number(e.monthlyRefund) || 0),
    iban: str(e.iban),
    wageAccount: str(e.wageAccount),
    allowances: allowances.map((a) => {
      const item = (a ?? {}) as Record<string, unknown>;
      return { name: str(item.name), amount: round3(Number(item.amount) || 0) };
    }),
    restDay: str(e.restDay, "الجمعة") || "الجمعة",
    active: e.active !== false,
    passportNumber: str(e.passportNumber),
    /* من سُجّل قبل الحقل: بلا بريد، ولا يُختلق له */
    email: str(e.email) || undefined,
    /* من سُجّل قبل الحقل: اشتراكه على جنسيته كما كان الحساب */
    insured: typeof e.insured === "boolean" ? e.insured : Boolean(e.isKuwaiti),
    workPermitStart: str(e.workPermitStart) || undefined,
    residencyStart: str(e.residencyStart) || undefined,
    workPermitExpiry: str(e.workPermitExpiry),
    residencyExpiry: str(e.residencyExpiry),
    notes: str(e.notes),
    /* وتقييماتُه تُقرأ كما كُتبت — وحقلٌ يُحفظ ولا يُحمَّل يسقط صامتاً */
    reviews: Array.isArray(e.reviews)
      ? (e.reviews as unknown[]).map(migrateReview)
      : undefined,
    probation: migrateProbation(e.probation),
  };
}

/**
 * فترةُ التجربة كما تُقرأ من الملفّ.
 *
 * وبلا بدايةٍ لا تجربة: فسطرٌ فارغٌ يُفتح تجربةً لمن هو على رأس العمل
 * منذ سنين، فيُنبَّه على قرارٍ لا محلَّ له. وحدُّها مئةٌ إن لم يُكتب،
 * ونتيجةٌ لا يعرفها النظامُ تُسقَط فتعود التجربةُ جاريةً — ولا يُطوى
 * قرارٌ خلفَ كلمةٍ لا تُفهم.
 */
function migrateProbation(raw: unknown): Employee["probation"] {
  if (!raw || typeof raw !== "object") return undefined;
  const p = raw as Record<string, unknown>;
  const start = str(p.start);
  if (!start) return undefined;
  const outcome = str(p.outcome);
  const days = Number(p.days);
  return {
    start,
    days: days > 0 ? Math.floor(days) : PROBATION_DAYS,
    outcome: (PROBATION_OUTCOMES as readonly string[]).includes(outcome)
      ? (outcome as ProbationOutcome)
      : undefined,
    decidedOn: str(p.decidedOn) || undefined,
    decidedBy: str(p.decidedBy) || undefined,
    decidedAt: str(p.decidedAt) || undefined,
    reason: str(p.reason) || undefined,
  };
}

function migrateAttendance(raw: unknown): AttendanceDay[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const a = (item ?? {}) as Record<string, unknown>;
      return {
        /*
          مشتقٌّ من الموظف واليوم لا مولَّدٌ عشوائياً.

          كان newId()، فيتغيّر معرّف اليوم الواحد في كل فتحةٍ للنظام.
          وذلك يفسد المقارنة مع الخادم — لا يستقرّ صفٌّ على حال — ولا
          يفيد أحداً: النظام كله يعرف يوم الموظف بالموظف واليوم لا
          بمعرّف، فاليوم الواحد لا يتكرّر.
        */
        id: str(a.id) || str(a.employeeId) + "|" + str(a.date),
        employeeId: str(a.employeeId),
        date: str(a.date),
        status: (ATTENDANCE_STATUSES.includes(
          a.status as AttendanceStatus
        )
          ? a.status
          : "حاضر") as AttendanceStatus,
        hours: Number(a.hours) || 0,
        overtimeHours: Number(a.overtimeHours) || 0,
        restDayHours: Number(a.restDayHours) || 0,
        holidayHours: Number(a.holidayHours) || 0,
        /*
          الجزاء وسببه وإقراره.

          ومن سُجّل قبل الحقل لا جزاء عليه — والغائب يبقى غائباً لا
          يُكتب صفراً، فلا يظهر يومٌ نظيفٌ وكأنّ عليه جزاءً قُدِّر بلا شيء.
        */
        penalty: Number(a.penalty) || undefined,
        penaltyReason: str(a.penaltyReason) || undefined,
        penaltyBy: str(a.penaltyBy) || undefined,
        penaltyApproved: a.penaltyApproved === true ? true : undefined,
        penaltyApprovedBy: str(a.penaltyApprovedBy) || undefined,
        penaltyApprovedAt: str(a.penaltyApprovedAt) || undefined,
        /*
          والمكافأةُ مثلُه حقلاً بحقل — وكانت ساقطةً من هذا الموضع كلِّه.

          فكلُّ شيءٍ فيها كان يعمل: النموذجُ يُثبتها، والسجلُّ يكتبها،
          والمسيّرُ يجمعها — ثمّ تمرّ من هنا فتُحذف. فلا تبلغ الخادمَ،
          ولا تعبر إغلاق المتصفّح، ولا تدخل مسيّراً. ولم تعمل المكافأةُ
          يوماً منذ كُتبت.
          وظهرت في ١ نوفمبر ٢٠٢٦: أمر صاحبُ الشركة بمكافأتَين — أربعين
          لنابتي أشو وأربعين لسولوماني ديارا عن فرق علاوة شهرين — فكُتب
          الأمرُ في سجلّ التدقيق ولم يبقَ للمكافأة أثرٌ في يومها.
          و«فحصُ الجزاء» كان يشترط عبورَ الجزاء دورةَ التخزين ولا يشترط
          عبورَ المكافأة: فالتوأمُ الذي كُتب أوّلاً حُرس، والثاني لا.
        */
        bonus: Number(a.bonus) || undefined,
        bonusReason: str(a.bonusReason) || undefined,
        bonusBy: str(a.bonusBy) || undefined,
        bonusApproved: a.bonusApproved === true ? true : undefined,
        bonusApprovedBy: str(a.bonusApprovedBy) || undefined,
        bonusApprovedAt: str(a.bonusApprovedAt) || undefined,
        note: str(a.note),
      };
    })
    .filter((a) => a.employeeId && a.date);
}

function migratePayrollSettings(raw: unknown): PayrollSettings {
  const base = defaultPayrollSettings();
  if (!raw || typeof raw !== "object") return base;
  const s = raw as Record<string, unknown>;
  const num = (key: keyof PayrollSettings, fallback: number) =>
    Number.isFinite(Number(s[key])) ? Number(s[key]) : fallback;

  return {
    ...base,
    dailyHours: num("dailyHours", base.dailyHours),
    weeklyHours: num("weeklyHours", base.weeklyHours),
    ramadanWeeklyHours: num("ramadanWeeklyHours", base.ramadanWeeklyHours),
    monthDays: num("monthDays", base.monthDays),
    overtimeRate: num("overtimeRate", base.overtimeRate),
    restDayRate: num("restDayRate", base.restDayRate),
    holidayRate: num("holidayRate", base.holidayRate),
    maxOvertimeDaily: num("maxOvertimeDaily", base.maxOvertimeDaily),
    maxOvertimeYearly: num("maxOvertimeYearly", base.maxOvertimeYearly),
    annualLeaveDays: num("annualLeaveDays", base.annualLeaveDays),
    sickLeaveTiers: Array.isArray(s.sickLeaveTiers)
      ? (s.sickLeaveTiers as unknown[]).map((t) => {
          const tier = (t ?? {}) as Record<string, unknown>;
          return {
            days: Number(tier.days) || 0,
            rate: Number(tier.rate) || 0,
          };
        })
      : base.sickLeaveTiers,
    eosFirstYears: num("eosFirstYears", base.eosFirstYears),
    eosDaysPerYearFirst: num("eosDaysPerYearFirst", base.eosDaysPerYearFirst),
    eosDaysPerYearAfter: num("eosDaysPerYearAfter", base.eosDaysPerYearAfter),
    eosCapMonths: num("eosCapMonths", base.eosCapMonths),
    maxDeductionPercent: num("maxDeductionPercent", base.maxDeductionPercent),
    socialInsuranceEnabled: s.socialInsuranceEnabled === true,
    socialInsuranceEmployee: num("socialInsuranceEmployee", 0),
    socialInsuranceEmployer: num("socialInsuranceEmployer", 0),
    socialInsuranceCeiling: num("socialInsuranceCeiling", 0),
  };
}

/* ------------------------------------------------------------------ */
/* عروض الأسعار                                                        */
/* ------------------------------------------------------------------ */

function migrateWorkItems(raw: unknown): WorkItem[] {
  // الكتالوج فارغ يعني نظاماً جديداً، فيبدأ من المنقول عن الإكسل
  if (!Array.isArray(raw) || raw.length === 0) return SEED_WORK_ITEMS;
  return raw
    .map((entry, index) => {
      const w = (entry ?? {}) as Record<string, unknown>;
      return {
        id: str(w.id) || `wi-${index + 1}`,
        stage: str(w.stage),
        section: str(w.section),
        name: str(w.name),
        detail: str(w.detail),
        description: str(w.description),
        unit: str(w.unit),
        quantity: Number(w.quantity) || 0,
        cost: Number(w.cost) || 0,
        costUpdatedAt: str(w.costUpdatedAt),
        costUpdatedBy: str(w.costUpdatedBy),
        price: Number(w.price) || 0,
        // البنود المنقولة قبل فصل المواد تُعدّ كلها مصنعية حتى تُفصَّل
        materialCost: Number(w.materialCost) || 0,
        materialPrice: Number(w.materialPrice) || 0,
        essential: w.essential === true,
        active: w.active !== false,
        notes: str(w.notes),
      };
    })
    .filter((w) => w.stage);
}

/**
 * إنهاءُ العقد كما حُفظ.
 *
 * وبلا سببٍ لا إنهاء: فالصفُّ الذي فيه وجهٌ ولا سببَ ناقصٌ لا يُحتجّ
 * به — وإنهاءٌ بلا سببٍ مكتوبٍ خلافٌ مؤجَّل. ولا يُسقط الصفُّ كلُّه
 * لذلك، فإسقاطُه يُعيد العقدَ «جارياً» وهو منتهٍ.
 */
function closureOf(raw: unknown): ContractClosure | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const c = raw as Record<string, unknown>;
  const kind = str(c.kind);
  if (!(CLOSURE_KINDS as readonly string[]).includes(kind)) return undefined;
  if (!str(c.date)) return undefined;
  return {
    kind: kind as ClosureKind,
    date: str(c.date),
    reason: str(c.reason),
    settledAmount:
      Number(c.settledAmount) > 0 ? round3(Number(c.settledAmount)) : undefined,
    note: str(c.note),
    by: str(c.by),
    at: str(c.at) || new Date().toISOString(),
    quittanceAt: str(c.quittanceAt) || undefined,
    quittanceBy: str(c.quittanceBy) || undefined,
  };
}

function migrateQuotationLine(raw: unknown): QuotationLine {
  const l = (raw ?? {}) as Record<string, unknown>;
  return {
    itemId: str(l.itemId),
    stage: str(l.stage),
    section: str(l.section),
    name: str(l.name),
    detail: str(l.detail),
    description: str(l.description),
    unit: str(l.unit),
    quantity: Number(l.quantity) || 0,
    cost: Number(l.cost) || 0,
    price: Number(l.price) || 0,
    materialCost: Number(l.materialCost) || 0,
    materialPrice: Number(l.materialPrice) || 0,
    essential: l.essential === true,
    chosen: l.chosen === true,
    custom: l.custom === true,
    /*
      والأصلُ الذكرُ: `false` وحدَها تُخفي. ولو كان الأصلُ الإخفاءَ
      لاختفت بنودُ العقود القائمة كلُّها بسكوتِ الحقل عنها.
    */
    showExcluded: l.showExcluded === false ? false : undefined,
    groupId: str(l.groupId) || undefined,
  };
}

function migrateQuotationGroup(raw: unknown): QuotationGroup {
  const g = (raw ?? {}) as Record<string, unknown>;
  return {
    id: str(g.id) || newId(),
    name: str(g.name),
    /* والأصلُ التفصيلُ: فمجموعةٌ بلا رأيٍ تُعرض كما كانت البنود */
    detailed: g.detailed === false ? false : true,
  };
}

function migrateFreeSection(raw: unknown): FreeSection {
  const f = (raw ?? {}) as Record<string, unknown>;
  const place = str(f.place);
  return {
    id: str(f.id) || newId(),
    title: str(f.title),
    place: (FREE_PLACES as string[]).includes(place)
      ? (place as FreePlace)
      : "ملاحظات",
    rows: Array.isArray(f.rows)
      ? (f.rows as unknown[]).map((entry) => {
          const r = (entry ?? {}) as Record<string, unknown>;
          return {
            id: str(r.id) || newId(),
            text: str(r.text),
            quantity: Number(r.quantity) > 0 ? Number(r.quantity) : undefined,
            unit: str(r.unit) || undefined,
            price: Number(r.price) > 0 ? round3(Number(r.price)) : undefined,
          };
        })
      : [],
  };
}

function migrateQuotations(raw: unknown): Quotation[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry, index) => {
      const q = (entry ?? {}) as Record<string, unknown>;
      const status = QUOTATION_STATUSES.includes(q.status as QuotationStatus)
        ? (q.status as QuotationStatus)
        : "مسودة";
      const scope = SCOPES.some((s) => s.key === q.scope)
        ? (q.scope as ScopeKey)
        : "هيكل أسود";
      const days = (key: string, fallback: number) =>
        Number.isFinite(Number(q[key])) && Number(q[key]) > 0
          ? Number(q[key])
          : fallback;

      return {
        id: str(q.id) || newId(),
        number: str(q.number) || `Q-${index + 1}`,
        date: str(q.date),
        status,
        clientName: str(q.clientName),
        clientPhone: str(q.clientPhone),
        clientCivilId: str(q.clientCivilId),
        clientAddress: str(q.clientAddress),
        area: str(q.area),
        block: str(q.block),
        plot: str(q.plot),
        licenseNumber: str(q.licenseNumber),
        buildingDescription: str(q.buildingDescription),
        builtArea: Number(q.builtArea) || 0,
        scope,
        pricingMode: PRICING_MODES.includes(q.pricingMode as PricingMode)
          ? (q.pricingMode as PricingMode)
          : "مصنعية ومواد",
        marginPercent: Number.isFinite(Number(q.marginPercent))
          ? Number(q.marginPercent)
          : QUOTATION_DEFAULTS.marginPercent,
        durationDays: days("durationDays", QUOTATION_DEFAULTS.durationDays),
        validityDays: days("validityDays", QUOTATION_DEFAULTS.validityDays),
        /*
          يوم التقديم للعميل. وما سبق هذا الحقل من العروض: المسودة لا
          تقديم لها، وما خرج عن المسودة فأقربُ ما يُعرف به تاريخُه.
        */
        submittedAt:
          str(q.submittedAt) ||
          (str(q.status) && str(q.status) !== "مسودة" ? str(q.date) : ""),
        lines: Array.isArray(q.lines)
          ? q.lines.map(migrateQuotationLine)
          : [],
        groups: Array.isArray(q.groups)
          ? (q.groups as unknown[]).map(migrateQuotationGroup)
          : undefined,
        freeSections: Array.isArray(q.freeSections)
          ? (q.freeSections as unknown[]).map(migrateFreeSection)
          : undefined,
        notes: str(q.notes),
        contractNumber: str(q.contractNumber),
        createdBy: str(q.createdBy),
        createdAt: str(q.createdAt) || new Date().toISOString(),
        updatedAt:
          str(q.updatedAt) || str(q.createdAt) || new Date().toISOString(),
      };
    })
    .filter((q) => q.number);
}

function migrateInvoices(raw: unknown): Invoice[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry, index) => {
      const v = (entry ?? {}) as Record<string, unknown>;
      return {
        id: str(v.id) || newId(),
        number: str(v.number) || `INV - ${String(index + 1).padStart(3, "0")}`,
        date: str(v.date),
        clientName: str(v.clientName),
        clientCivilId: str(v.clientCivilId),
        clientPhone: str(v.clientPhone),
        projectLocation: str(v.projectLocation),
        project: str(v.project),
        contractTitle: str(v.contractTitle),
        installmentLabel: str(v.installmentLabel),
        contractNumber: str(v.contractNumber),
        installmentNumber: Number(v.installmentNumber) || 0,
        paymentMethod: str(v.paymentMethod),
        lines: Array.isArray(v.lines)
          ? v.lines.map((l) => {
              const line = (l ?? {}) as Record<string, unknown>;
              return {
                description: str(line.description),
                amount: Number(line.amount) || 0,
              };
            })
          : [],
        notes: str(v.notes),
        createdBy: str(v.createdBy),
        createdAt: str(v.createdAt) || new Date().toISOString(),
      };
    })
    .filter((v) => v.number);
}

function migratePayrollRuns(raw: unknown): PayrollRun[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const r = (item ?? {}) as Record<string, unknown>;
      const status = ["مسودة", "معتمد", "مرحّل"].includes(String(r.status))
        ? (r.status as PayrollRun["status"])
        : "مسودة";
      return {
        id: str(r.id) || newId(),
        month: str(r.month),
        fiscalYear: Number(r.fiscalYear) || fiscalYearOf(str(r.month) + "-01"),
        status,
        createdAt: str(r.createdAt),
        createdBy: str(r.createdBy),
        approvedAt: str(r.approvedAt),
        approvedBy: str(r.approvedBy),
        postedMovementIds: Array.isArray(r.postedMovementIds)
          ? (r.postedMovementIds as unknown[]).map((x) => str(x))
          : [],
        lines: Array.isArray(r.lines) ? (r.lines as PayrollRun["lines"]) : [],
        deductions:
          r.deductions && typeof r.deductions === "object"
            ? (r.deductions as Record<string, number>)
            : {},
        note: str(r.note),
      };
    })
    .filter((r) => r.month);
}

function migrateChart(raw: unknown): Account[] {
  if (!Array.isArray(raw) || raw.length === 0) return GENERATED_CHART;
  return raw
    .map((item) => {
      const a = (item ?? {}) as Record<string, unknown>;
      return {
        code: str(a.code),
        name: str(a.name),
        parent: str(a.parent),
        type: str(a.type) as Account["type"],
        nature: str(a.nature) as Account["nature"],
        level: Number(a.level) || 3,
        statement: str(a.statement),
        active: a.active !== false,
        postable: a.postable === true,
      };
    })
    .filter((a) => /^\d{3,6}$/.test(a.code) && a.name);
}

function migrateItems(raw: unknown): ItemDefinition[] {
  if (!Array.isArray(raw)) return GENERATED_ITEMS;
  return raw
    .map((item) => {
      const i = (item ?? {}) as Record<string, unknown>;
      return {
        code: str(i.code),
        name: str(i.name),
        account: str(i.account),
      };
    })
    .filter((i) => i.code && i.name);
}

function migratePayments(raw: unknown): PaymentMethod[] {
  if (!Array.isArray(raw)) return GENERATED_PAYMENTS;
  return raw
    .map((item) => {
      const p = (item ?? {}) as Record<string, unknown>;
      return { label: str(p.label), account: str(p.account) };
    })
    .filter((p) => p.label);
}

function migratePeople(raw: unknown): string[] {
  if (!Array.isArray(raw)) return DEFAULT_PEOPLE;
  const names = raw.map((n) => str(n).trim()).filter(Boolean);
  return names.length ? [...new Set(names)] : DEFAULT_PEOPLE;
}

function migrateYearLocks(raw: unknown): YearLocks {
  if (!raw || typeof raw !== "object") return {};
  const out: YearLocks = {};
  for (const [year, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}$/.test(year)) continue;
    const v = (value ?? {}) as Record<string, unknown>;
    out[year] = {
      closedAt: str(v.closedAt) || new Date().toISOString(),
      closedBy: str(v.closedBy),
      note: str(v.note),
    };
  }
  return out;
}

function migrateAudit(raw: unknown): AuditEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const e = (item ?? {}) as Record<string, unknown>;
      return {
        /*
          مشتقٌّ من القيد نفسه لا مولَّدٌ عشوائياً.

          كان newId()، فقيدٌ بلا معرّف يأخذ معرّفاً جديداً في كل فتحةٍ
          للنظام — فلا يستقرّ على حال، ويظهر في المقارنة مع الخادم
          مختلفاً أبداً. وهو عين ما وقع في سجلّ الحضور.
        */
        id: str(e.id) || `${str(e.at)}|${str(e.user)}|${str(e.action)}`,
        at: str(e.at),
        user: str(e.user),
        action: str(e.action) as AuditEntry["action"],
        entity: str(e.entity) as AuditEntry["entity"],
        summary: str(e.summary),
        before: e.before == null ? undefined : str(e.before),
        after: e.after == null ? undefined : str(e.after),
      };
    })
    .filter((e) => e.at && e.summary)
    .slice(0, AUDIT_LIMIT);
}

function migrateUser(raw: unknown): User {
  const u = (raw ?? {}) as Record<string, unknown>;
  // القائمة تُشتق من تعريف الأدوار نفسه، فلا تُنسى إضافة دور جديد هنا
  const role = ROLES.some((r) => r.key === u.role)
    ? (u.role as RoleKey)
    : "custom";

  const stored = Array.isArray(u.permissions) ? (u.permissions as string[]) : [];

  /*
   * دورا المالك والمدير العام معرَّفان بأنهما «كل الصلاحيات بلا استثناء»،
   * فيُمنحان الصلاحيات المضافة حديثاً تلقائياً. بدون هذا يبقى حساب أُنشئ
   * قبل إضافة صلاحية محروماً منها إلى الأبد.
   *
   * أما بقية الأدوار فلا تُمنح شيئاً لم يُقرَّر لها صراحةً — منح صلاحية
   * بلا قرار أخطر من حجبها.
   */
  const kept = stored.filter((p): p is Permission =>
    ALL_PERMISSIONS.includes(p as Permission)
  );

  /*
   * والمستحقات استثناءٌ مقصود في دور المهندس: طلبها مجلس الإدارة
   * والمهندسون معاً في ٢٧ سبتمبر ٢٠٢٦، فتُمنح لمن سُجّل قبلها — وإلا
   * بقي كلُّ مهندسٍ قائم محروماً منها حتى تُؤشَّر له يدوياً.
   */
  const dues: Permission[] =
    role === "engineer"
      ? (["dues.view", "dues.create"] as Permission[]).filter(
          (p) => !kept.includes(p)
        )
      : [];

  const permissions =
    role === "owner" || role === "manager"
      ? ALL_PERMISSIONS
      : [...kept, ...dues];

  return {
    id: str(u.id) || newId(),
    name: str(u.name),
    jobTitle: str(u.jobTitle),
    role,
    permissions,
    pinHash: str(u.pinHash),
    // الحسابات القائمة لم تُعَد تعيينها، فلا تُجبَر على التغيير
    mustChangePin: u.mustChangePin === true,
    active: u.active !== false,
    createdAt: str(u.createdAt) || new Date().toISOString(),
    lastSeenAt: str(u.lastSeenAt),
  };
}

function migrateCompany(raw: unknown): CompanyProfile {
  const c = (raw ?? {}) as Record<string, unknown>;
  const base = defaultCompany();
  return {
    name: str(c.name) || base.name,
    nameEn: str(c.nameEn),
    logo: str(c.logo),
    address: str(c.address),
    phone: str(c.phone),
    email: str(c.email),
    crNumber: str(c.crNumber),
    approvalThreshold: Math.max(0, Number(c.approvalThreshold) || 0),
    backupEveryDays: Math.max(1, Number(c.backupEveryDays) || base.backupEveryDays),
  };
}

/** تكلفة الاستلام، أو null إن كان سعر الوحدة غير معرّف */
export function receiptCost(receipt: MaterialReceipt): number | null {
  if (receipt.unitPrice == null) return null;
  return round3(receipt.quantity * receipt.unitPrice);
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const str = (v: unknown, fallback = "") =>
  typeof v === "string" ? v : v == null ? fallback : String(v);

/* ------------------------------------------------------------------ */
/* الترحيل                                                             */
/* ------------------------------------------------------------------ */

/** حصص الدفعات كما تُقرأ من ملفٍ أو من القاعدة — والفارغ ليس شيئاً */
function dueSplitsOf(raw: unknown): DueSplit[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return { dueId: str(o.dueId), amount: round3(Number(o.amount) || 0) };
    })
    .filter((x) => x.dueId && x.amount > 0);
  return list.length > 0 ? list : undefined;
}

function splitsOf(raw: unknown): InstallmentSplit[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw
    .map((x) => {
      const part = (x ?? {}) as Record<string, unknown>;
      return {
        number: Number(part.number) || 0,
        amount: round3(Number(part.amount) || 0),
      };
    })
    .filter((x) => x.number > 0 && x.amount > 0);
  return list.length > 0 ? list : undefined;
}

function migrateMovement(raw: unknown): Movement {
  const m = (raw ?? {}) as Record<string, unknown>;

  const date = str(m.date);
  const itemCode = str(m.itemCode);
  const itemName = str(m.itemName) || str(m.item);

  // النسخ القديمة لم تكن تخزّن طرفَي القيد، فنشتقهما من البند إن أمكن
  let debitCode = str(m.debitCode);
  let creditCode = str(m.creditCode);
  if (!debitCode && !creditCode) {
    const derived = itemAccount(itemCode || itemName);
    if (derived) debitCode = derived;
  }

  return {
    id: str(m.id) || newId(),
    entryNo: Number(m.entryNo) || 0,
    fiscalYear: Number(m.fiscalYear) || fiscalYearOf(date),
    date,
    movementType: str(m.movementType),
    description: str(m.description),
    itemCode,
    itemName,
    debitCode,
    creditCode,
    amount: round3(Number(m.amount) || 0),
    project: str(m.project),
    person: str(m.person),
    paymentMethod: str(m.paymentMethod),
    party: str(m.party),
    // الحركات المسجّلة قبل إقرار دورة الاعتماد معتمدة، وإلا اختفت الدفاتر كلها
    approval: APPROVAL_STATES.includes(m.approval as ApprovalState)
      ? (m.approval as ApprovalState)
      : "معتمدة",
    approvedBy: str(m.approvedBy),
    approvedAt: str(m.approvedAt),
    approvalNote: str(m.approvalNote),
    contractNumber: str(m.contractNumber) || undefined,
    installmentNumber: Number(m.installmentNumber) || undefined,
    /*
      توزيع المبلغ على أكثر من دفعة — يُقرأ كما كُتب. والفارغ يعود
      undefined لا مصفوفةً فارغة، وإلا اختلفت الحركة عن نفسها في
      المقارنة مع الخادم فأُرسلت بلا سبب.
    */
    installmentSplits: splitsOf(m.installmentSplits),
    /* ربط السداد باستحقاقه — فارغٌ في غير حركات المستحقات */
    dueId: str(m.dueId) || undefined,
    /* توزيع السداد على المستحقات — يُقرأ كما كُتب، والفارغ undefined */
    dueSplits: dueSplitsOf(m.dueSplits),
    /* والفراغُ هو العادة، فلا يُحفظ لها اسم */
    urgency: str(m.urgency) || undefined,
    source: m.source === "excel" ? "excel" : "app",
  };
}

function migrateReview(raw: unknown): WorkReview {
  const r = (raw ?? {}) as Record<string, unknown>;
  const period = str(r.period);
  const score = (key: string) => {
    const n = Number(r[key]);
    if (!Number.isFinite(n) || n <= 0) return 0;
    /* ولا تُقبل درجةٌ فوق الحدّ: فمن كتب عشرةً من خمسةٍ أفسد كلَّ متوسّط */
    return Math.min(Math.round(n), REVIEW_MAX);
  };
  return {
    id: str(r.id) || newId(),
    period: (REVIEW_PERIODS as readonly string[]).includes(period)
      ? (period as (typeof REVIEW_PERIODS)[number])
      : "أسبوعيّ",
    from: str(r.from),
    to: str(r.to) || str(r.from),
    attendance: score("attendance"),
    output: score("output"),
    activity: score("activity"),
    obedience: score("obedience"),
    tasks: score("tasks"),
    note: str(r.note),
    by: str(r.by),
    at: str(r.at) || new Date().toISOString(),
    proposedBonus:
      Number(r.proposedBonus) > 0 ? round3(Number(r.proposedBonus)) : undefined,
    orderedBy: str(r.orderedBy) || undefined,
    orderedAt: str(r.orderedAt) || undefined,
    orderedAmount:
      Number(r.orderedAmount) > 0 ? round3(Number(r.orderedAmount)) : undefined,
    bonusDate: str(r.bonusDate) || undefined,
  };
}

function migrateMinute(raw: unknown): Minute {
  const m = (raw ?? {}) as Record<string, unknown>;
  const period = str(m.period);
  const kind = str(m.kind);
  return {
    id: str(m.id) || newId(),
    date: str(m.date),
    period: (MINUTE_PERIODS as readonly string[]).includes(period)
      ? (period as MinutePeriod)
      : "طارئ",
    project: str(m.project),
    kind: (MINUTE_KINDS as readonly string[]).includes(kind)
      ? (kind as MinuteKind)
      : "اجتماع",
    title: str(m.title),
    attendees: str(m.attendees),
    body: str(m.body),
    decisions: Array.isArray(m.decisions)
      ? (m.decisions as unknown[]).map((entry) => {
          const d = (entry ?? {}) as Record<string, unknown>;
          return {
            id: str(d.id) || newId(),
            text: str(d.text),
            owner: str(d.owner),
            due: str(d.due),
            done: d.done === true,
            doneAt: str(d.doneAt),
          };
        })
      : [],
    /*
      والصورةُ مسارٌ لا بيانات: فمن حفظ الصورةَ في الصفّ ضخّم النسخةَ
      الاحتياطية حتى تُخفق، فخسر الدفاترَ كلَّها لأجل صورة. فيُسقَط
      كلُّ ما جاء بصيغة data: — ولا يُحفظ.
    */
    photos: Array.isArray(m.photos)
      ? (m.photos as unknown[])
          .map((entry) => {
            const p = (entry ?? {}) as Record<string, unknown>;
            return {
              id: str(p.id) || newId(),
              path: str(p.path),
              caption: str(p.caption),
              size: Number(p.size) > 0 ? Number(p.size) : 0,
            };
          })
          .filter((p) => p.path !== "" && !p.path.startsWith("data:"))
      : [],
    createdBy: str(m.createdBy),
    createdAt: str(m.createdAt) || new Date().toISOString(),
  };
}

function migrateParty(raw: unknown): Party {
  const p = (raw ?? {}) as Record<string, unknown>;
  const kind = str(p.kind);
  return {
    id: str(p.id) || newId(),
    name: str(p.name),
    /* والأصلُ «مقاول»: فهو أكثرُ من يُسجَّل، ونوعٌ مجهولٌ لا يُسقط الصفّ */
    kind: (COUNTERPARTY_TYPES as readonly string[]).includes(kind)
      ? (kind as CounterpartyType)
      : "مقاول",
    specialty: str(p.specialty),
    phone: str(p.phone),
    civilId: str(p.civilId),
    address: str(p.address),
    nationality: str(p.nationality),
    licenseNumber: str(p.licenseNumber),
    notes: str(p.notes),
    active: p.active !== false,
    createdAt: str(p.createdAt) || new Date().toISOString(),
  };
}

function migrateMessage(raw: unknown): Message {
  const m = (raw ?? {}) as Record<string, unknown>;
  const state = str(m.state);
  return {
    id: str(m.id) || newId(),
    fromName: str(m.fromName),
    toUser: str(m.toUser),
    toName: str(m.toName),
    body: str(m.body),
    page: str(m.page),
    about: str(m.about),
    state: (MESSAGE_STATES as string[]).includes(state)
      ? (state as MessageState)
      : "جديدة",
    createdAt: str(m.createdAt) || new Date().toISOString(),
    readAt: str(m.readAt),
    doneAt: str(m.doneAt),
    doneNote: str(m.doneNote),
  };
}

function migrateProject(raw: unknown): Project {
  const p = (raw ?? {}) as Record<string, unknown>;
  return {
    id: str(p.id) || newId(),
    name: str(p.name),
    budget: round3(Number(p.budget) || 0),
    startDate: str(p.startDate),
    status: str(p.status, "نشط") || "نشط",
    insurer: str(p.insurer) || undefined,
    policyNumber: str(p.policyNumber) || undefined,
    endDate: str(p.endDate) || undefined,
    insuranceStart: str(p.insuranceStart) || undefined,
    insuranceEnd: str(p.insuranceEnd) || undefined,
    insuranceValue: Number(p.insuranceValue) > 0
      ? round3(Number(p.insuranceValue))
      : undefined,
    insuranceNote: str(p.insuranceNote) || undefined,
    subsidy: Array.isArray(p.subsidy)
      ? (p.subsidy as unknown[]).map((raw) => {
          const line = (raw ?? {}) as Record<string, unknown>;
          return {
            id: str(line.id) || newId(),
            material: str(line.material),
            quantity: round3(Number(line.quantity) || 0),
            unit: str(line.unit),
            value: round3(Number(line.value) || 0),
            feesOn: str(line.feesOn) || undefined,
            note: str(line.note) || undefined,
          };
        })
      : undefined,
    subsidyDraws: Array.isArray(p.subsidyDraws)
      ? (p.subsidyDraws as unknown[]).map((raw) => {
          const draw = (raw ?? {}) as Record<string, unknown>;
          return {
            id: str(draw.id) || newId(),
            lineId: str(draw.lineId),
            date: str(draw.date),
            quantity: round3(Number(draw.quantity) || 0),
            value: round3(Number(draw.value) || 0),
            permit: str(draw.permit) || undefined,
            entryNo: str(draw.entryNo) || undefined,
            note: str(draw.note) || undefined,
          };
        })
      : undefined,
  };
}

/**
 * الطرفُ الثالثُ كما يُقرأ من الملفّ.
 *
 * وبلا اسمٍ لا طرف: فصفةٌ أو هاتفٌ بلا اسمٍ يُنشئ طرفاً ثالثاً
 * مجهولاً في عقدٍ ثنائيّ، فتُعرض عليه دفعاتٌ وتُطبع له خانةُ
 * توقيعٍ لا صاحبَ لها.
 */
function migrateThirdParty(raw: unknown): Contractor["thirdParty"] {
  if (!raw || typeof raw !== "object") return undefined;
  const t = raw as Record<string, unknown>;
  const name = str(t.name).trim();
  if (!name) return undefined;
  return {
    name,
    role: str(t.role),
    civilId: str(t.civilId),
    phone: str(t.phone),
    address: str(t.address),
  };
}

/**
 * رقمٌ قد يكون صفراً بإرادة كاتبه.
 *
 * و`Number(x) || d` يردّ الصفرَ إلى الافتراض، فلا يُفرَّق بين من لم
 * يكتب شيئاً ومن كتب صفراً — وهما في الشروط ضدّان: الأوّلُ عقدٌ قديمٌ
 * يُملأ من القالب، والثاني شرطٌ نُصّ على رفعه.
 */
const numberOrDefault = (value: unknown, fallback: number): number => {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

function migrateContractor(raw: unknown): Contractor {
  const c = (raw ?? {}) as Record<string, unknown>;
  const installments = Array.isArray(c.installments) ? c.installments : [];
  return {
    id: str(c.id) || newId(),
    name: str(c.name),
    specialty: str(c.specialty),
    phone: str(c.phone),
    project: str(c.project),
    contractNumber: str(c.contractNumber),
    contractType: str(c.contractType),
    closure: closureOf(c.closure),
    workType: str(c.workType),
    contractValue: round3(Number(c.contractValue) || 0),
    installmentsCount: Number(c.installmentsCount) || installments.length,

    // العقود المسجّلة قبل إضافة التمييز كلها عقود مقاولين
    counterpartyType: COUNTERPARTY_TYPES.includes(
      c.counterpartyType as CounterpartyType
    )
      ? (c.counterpartyType as CounterpartyType)
      : "مقاول",
    documentType: str(c.documentType, "عقد") || "عقد",
    parentContractNumber: str(c.parentContractNumber),
    contractDate: str(c.contractDate),
    thirdParty: migrateThirdParty(c.thirdParty),
    durationNote: str(c.durationNote) || undefined,
    /* ولا تُفتح مدّةٌ إلّا بإعلان: العقودُ كلُّها قبل اليوم محسوبةُ المدّة */
    durationOpen: c.durationOpen === true,

    civilId: str(c.civilId),
    passportNumber: str(c.passportNumber),
    nationality: str(c.nationality),
    address: str(c.address),

    plot: str(c.plot),
    block: str(c.block),
    area: str(c.area),
    licenseNumber: str(c.licenseNumber),
    buildingDescription: str(c.buildingDescription),

    // العقود القديمة بلا شروط رقمية — تُملأ من القالب لا بأصفار مضلّلة
    durationDays: Number(c.durationDays) || CONTRACT_DEFAULTS.durationDays,
    expectedEndDate: str(c.expectedEndDate) || undefined,
    delayPenaltyPerDay:
      Number(c.delayPenaltyPerDay) || CONTRACT_DEFAULTS.delayPenaltyPerDay,
    /*
      وصفرُ السقف إرادةٌ لا غياب: «بلا حدٍّ أعلى للغرامات» شرطٌ
      يُتَّفق عليه — وهو في ملحق أرابكو ٤٠٠٧/١. وكان الصفرُ يُقرأ
      غياباً فيُعاد إلى ٥٪، فيُطبع في العقد سقفٌ لم يُتّفق عليه،
      ويُحسب في المدد حدٌّ يقطع المطالبة عند خمسةٍ في المئة.
    */
    maxPenaltyPercent: numberOrDefault(
      c.maxPenaltyPercent,
      CONTRACT_DEFAULTS.maxPenaltyPercent
    ),
    terminationAfterDays:
      Number(c.terminationAfterDays) || CONTRACT_DEFAULTS.terminationAfterDays,
    warrantyYears: Number(c.warrantyYears) || CONTRACT_DEFAULTS.warrantyYears,
    /* من كُتب قبل الحقل: غيرُ محدَّد — فالصمت لا يُحسب تغطيةً ولا إعفاء */
    insuranceDuty:
      c.insuranceDuty === "المقاول" || c.insuranceDuty === "لا تلزم"
        ? c.insuranceDuty
        : undefined,
    insuranceNote: str(c.insuranceNote) || undefined,

    preamble: str(c.preamble),
    clauses: Array.isArray(c.clauses)
      ? c.clauses.map((raw, index) => {
          const cl = (raw ?? {}) as Record<string, unknown>;
          return {
            id: str(cl.id) || `cl-${index}`,
            title: str(cl.title),
            body: str(cl.body),
          };
        })
      : DEFAULT_CLAUSES.map((cl, index) => ({ ...cl, id: `cl-${index}` })),
    firstPartyObligations: Array.isArray(c.firstPartyObligations)
      ? (c.firstPartyObligations as unknown[]).map((o) => str(o)).filter(Boolean)
      : [],
    obligations: Array.isArray(c.obligations)
      ? (c.obligations as unknown[]).map((o) => str(o)).filter(Boolean)
      : [...DEFAULT_OBLIGATIONS],
    /*
      ولا افتراضَ لها: العقودُ كلُّها قبل اليوم بلا بنودٍ معدَّلة،
      والملحقُ الذي لم يُعدِّل شرطاً لا يُطبع له بندٌ فارغ.
    */
    amendedTerms: Array.isArray(c.amendedTerms)
      ? (c.amendedTerms as unknown[]).map((o) => str(o)).filter(Boolean)
      : [],
    /*
      وبندٌ بلا مفتاحٍ يُطرح: لا يُعرف على أيِّ بندٍ يعلو، فبقاؤه
      يُثقل الصورةَ بما لا يُطبع.
    */
    sheetClauses: Array.isArray(c.sheetClauses)
      ? (c.sheetClauses as unknown[])
          .map((raw) => {
            const e = (raw ?? {}) as Record<string, unknown>;
            return {
              key: str(e.key),
              title: str(e.title),
              body: str(e.body),
              hidden: e.hidden === true,
            };
          })
          .filter((e) => e.key)
      : [],
    notes: str(c.notes, DEFAULT_NOTES) || DEFAULT_NOTES,
    installments: installments.map((i, index) => {
      const item = (i ?? {}) as Record<string, unknown>;
      const status = str(item.status, "غير مستحقة") || "غير مستحقة";
      return {
        number: Number(item.number) || index + 1,
        value: str(item.value),
        condition: str(item.condition),
        status,
        // البيانات القديمة: الدفعة المدفوعة تعني أن مرحلتها اعتُمدت ضمناً
        approved:
          typeof item.approved === "boolean"
            ? item.approved
            : status.includes("مدفوع"),
        approvedBy: str(item.approvedBy),
        approvedAt: str(item.approvedAt),
        approvalNote: str(item.approvalNote),
        /*
         * الدفعات المعتمدة قبل إقرار الخطوة الثانية تُعدّ مُقرّة أيضاً —
         * وإلا صارت دفعات مصروفة فعلاً «غير مستحقة» بأثر رجعي.
         */
        confirmed:
          typeof item.confirmed === "boolean"
            ? item.confirmed
            : typeof item.approved === "boolean"
            ? item.approved
            : status.includes("مدفوع"),
        confirmedBy: str(item.confirmedBy),
        confirmedAt: str(item.confirmedAt),
        confirmNote: str(item.confirmNote),
        /* ولا يُستنبط من تاريخ الاعتماد: ذاك تاريخُ إدخالٍ قد يسبقه عمرٌ */
        dueDate: str(item.dueDate) || undefined,
        expectedDate: str(item.expectedDate) || undefined,
        stalled: item.stalled === true ? true : undefined,
        stalledReason: str(item.stalledReason) || undefined,
        stalledAt: str(item.stalledAt) || undefined,
        /* ومن يدفعها — وفارغٌ يعني الشركة، فلا يتغيّر عقدٌ قديم */
        payer:
          str(item.payer).trim() === "الطرف الثالث"
            ? "الطرف الثالث"
            : undefined,
        externalPaid: str(item.externalPaid) || undefined,
        externalNote: str(item.externalNote) || undefined,
        deduction: str(item.deduction) || undefined,
        deductionReason: str(item.deductionReason) || undefined,
        // تمثيل جدول العقد — اختياري، والقديم بلا شيء منه
        no: Number(item.no) > 0 ? Number(item.no) : undefined,
        stage: str(item.stage) || undefined,
        materials: str(item.materials) || undefined,
        rows: Array.isArray(item.rows)
          ? (item.rows as unknown[]).map((r) => {
              const row = (r ?? {}) as Record<string, unknown>;
              return { item: str(row.item), description: str(row.description) };
            })
          : undefined,
        informational: item.informational === true ? true : undefined,
        banner: str(item.banner) || undefined,
      };
    }),
  };
}

const optionalPrice = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? round3(n) : null;
};

/**
 * مورّدُ مادةٍ بسعره.
 *
 * والمورّدُ بلا اسمٍ لا يُحفظ: صفٌّ فارغٌ في القائمة المنسدلة يُختار
 * سهواً فيُحسب سعرُه صفراً، فتخرج الفاتورةُ ناقصةً ولا يُدرى لماذا.
 */
function migrateSupplier(raw: unknown): MaterialSupplier {
  const s = (raw ?? {}) as Record<string, unknown>;
  return {
    id: str(s.id) || newId(),
    party: str(s.party),
    price: round3(Number(s.price) || 0),
  };
}

/*
  وكلُّ حقلٍ جديدٍ يُذكر هنا أو لا وجودَ له: فـ asStored تُبنى من هذه
  الدالّة، فما أسقطته لا تراه المقارنةُ ولا يُرفع إلى الخادم أبداً.
  وقعت تلك في المكافآت: كُتبت في الشاشة وسُجّلت في التدقيق، ثمّ لم
  تُحفظ — لأنّ migrateAttendance لم تكن تعرفها.
*/
function migrateMaterial(raw: unknown): Material {
  const m = (raw ?? {}) as Record<string, unknown>;
  return {
    id: str(m.id) || newId(),
    name: str(m.name),
    unitPrice: optionalPrice(m.unitPrice),
    department: str(m.department),
    unit: str(m.unit),
    basis: isBasis(m.basis) ? m.basis : DEFAULT_BASIS,
    perUnit: round3(Number(m.perUnit) || 0),
    suppliers: Array.isArray(m.suppliers)
      ? m.suppliers.map(migrateSupplier).filter((s) => s.party !== "")
      : [],
    note: str(m.note),
  };
}

function migrateReceipt(raw: unknown): MaterialReceipt {
  const r = (raw ?? {}) as Record<string, unknown>;
  const date = str(r.date);
  return {
    id: str(r.id) || newId(),
    date,
    fiscalYear: Number(r.fiscalYear) || fiscalYearOf(date),
    project: str(r.project),
    material: str(r.material),
    quantity: round3(Number(r.quantity) || 0),
    unitPrice: optionalPrice(r.unitPrice),
    receivedBy: str(r.receivedBy),
    note: str(r.note),
  };
}

const isAccountCode = (key: string) => /^\d{4}$/.test(key);
const isYearKey = (key: string) => /^\d{4}$/.test(key) && Number(key) > 1990;

function migrateYearOpening(raw: unknown): YearOpening {
  if (!raw || typeof raw !== "object") return {};
  const out: YearOpening = {};
  for (const [code, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isAccountCode(code)) continue;
    const v = (value ?? {}) as Record<string, unknown>;
    out[code] = { debit: str(v.debit), credit: str(v.credit) };
  }
  return out;
}

/**
 * الأرصدة الافتتاحية صارت مفهرسة بالسنة. البيانات القديمة كانت مسطّحة
 * (رقم الحساب مباشرة)، فتُنسب إلى السنة الحالية.
 */
function migrateOpeningBalances(raw: unknown): OpeningBalances {
  if (!raw || typeof raw !== "object") return {};
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length === 0) return {};

  const looksFlat = entries.some(([key, value]) => {
    if (!isAccountCode(key)) return false;
    const v = (value ?? {}) as Record<string, unknown>;
    return "debit" in v || "credit" in v;
  });

  if (looksFlat) {
    return { [String(new Date().getFullYear())]: migrateYearOpening(raw) };
  }

  const out: OpeningBalances = {};
  for (const [year, value] of entries) {
    if (!isYearKey(year)) continue;
    out[year] = migrateYearOpening(value);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* التحميل والحفظ                                                      */
/* ------------------------------------------------------------------ */

export type LoadResult = { state: AppState; errors: string[] };

function readKey(key: string, errors: string[]): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    // بيانات تالفة: لا نُسقط التطبيق ولا نمحو الأصل — نُبلغ فقط
    errors.push(`تعذّرت قراءة «${key}» من التخزين المحلي (بيانات تالفة).`);
    return null;
  }
}

/**
 * أفي هذا الجهاز نسخةٌ من بيانات الشركة؟
 *
 * جهازٌ فُتح لأول مرة لا نسخة فيه، وما يعرضه النظام حينئذٍ قيمٌ
 * افتراضية لا بياناتُ شركة. فلا يُقاس عليها، ولا يُدفع بها إلى الخادم:
 * الفراغ ليس رأياً في البيانات.
 */
/**
 * ما يدلّ على نسخةٍ حقيقية: صفٌّ واحدٌ من عمل الشركة.
 *
 * ولا يُسأل عن دليل الحسابات ولا طرق الدفع ولا الأسماء ولا بيانات
 * الشركة — فتلك يملؤها النظام بقيمٍ افتراضية من عنده. ولا عن سجلّ
 * التدقيق، فإن أول دخولٍ يكتب فيه قيداً. فلو قيس بها لقال جهازٌ لم
 * يرَ من بيانات الشركة شيئاً: «عندي نسخة».
 */
const DATA_KEYS = [
  KEYS.movements,
  KEYS.projects,
  KEYS.contractors,
  KEYS.users,
  KEYS.employees,
  KEYS.attendance,
  KEYS.materials,
  KEYS.materialReceipts,
  KEYS.payrollRuns,
  KEYS.workItems,
  KEYS.quotations,
  KEYS.invoices,
];

export function hasStoredState(): boolean {
  if (typeof window === "undefined") return false;
  return DATA_KEYS.some((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0;
    } catch {
      /* مفتاحٌ تالف: لا يُعدّ نسخة، ويُقرأ الخبر من غيره */
      return false;
    }
  });
}

export function loadState(): LoadResult {
  const errors: string[] = [];
  const state = emptyState();
  if (typeof window === "undefined") return { state, errors };

  const movements = readKey(KEYS.movements, errors);
  if (Array.isArray(movements)) state.movements = movements.map(migrateMovement);

  const projects = readKey(KEYS.projects, errors);
  if (Array.isArray(projects)) state.projects = projects.map(migrateProject);

  const contractors = readKey(KEYS.contractors, errors);
  if (Array.isArray(contractors))
    state.contractors = contractors.map(migrateContractor);

  state.openingBalances = migrateOpeningBalances(
    readKey(KEYS.openingBalances, errors)
  );

  const materials = readKey(KEYS.materials, errors);
  if (Array.isArray(materials)) state.materials = materials.map(migrateMaterial);

  const receipts = readKey(KEYS.materialReceipts, errors);
  if (Array.isArray(receipts))
    state.materialReceipts = receipts.map(migrateReceipt);

  state.company = migrateCompany(readKey(KEYS.company, errors));

  const users = readKey(KEYS.users, errors);
  if (Array.isArray(users)) state.users = users.map(migrateUser);

  state.audit = migrateAudit(readKey(KEYS.audit, errors));
  state.yearLocks = migrateYearLocks(readKey(KEYS.yearLocks, errors));

  state.chart = migrateChart(readKey(KEYS.chart, errors));
  state.items = migrateItems(readKey(KEYS.items, errors));
  state.payments = migratePayments(readKey(KEYS.payments, errors));
  state.people = migratePeople(readKey(KEYS.people, errors));

  const employees = readKey(KEYS.employees, errors);
  if (Array.isArray(employees)) state.employees = employees.map(migrateEmployee);
  state.attendance = migrateAttendance(readKey(KEYS.attendance, errors));
  state.payrollRuns = migratePayrollRuns(readKey(KEYS.payrollRuns, errors));
  state.payrollSettings = migratePayrollSettings(
    readKey(KEYS.payrollSettings, errors)
  );

  state.workItems = migrateWorkItems(readKey(KEYS.workItems, errors));
  state.quotations = migrateQuotations(readKey(KEYS.quotations, errors));
  state.invoices = migrateInvoices(readKey(KEYS.invoices, errors));

  return { state, errors };
}

/** الحد الذي يُعدّ فقدانه فقداناً جماعياً لا حذفاً مقصوداً */
const MASS_LOSS_THRESHOLD = 3;

/**
 * يكتب مصفوفة، ويرفض أن يمحو بيانات قائمة بمصفوفة فارغة.
 *
 * حذف آخر سجل أو سجلين تصرّف طبيعي فيُسمح به. أما أن تصبح مجموعة فيها
 * ثلاثة سجلات أو أكثر فارغةً دفعةً واحدة فهو فقدان لا قرار، ويُمنع.
 * يعيد اسم المجموعة إن مُنع، وإلا null.
 */
function writeArray(key: string, label: string, value: unknown[]): string | null {
  if (value.length === 0) {
    try {
      const existing = localStorage.getItem(key);
      if (existing) {
        const parsed = JSON.parse(existing);
        if (Array.isArray(parsed) && parsed.length >= MASS_LOSS_THRESHOLD) {
          return `${label} (${parsed.length})`;
        }
      }
    } catch {
      // تعذّرت القراءة: نكتب كالمعتاد بدل تعطيل الحفظ
    }
  }
  localStorage.setItem(key, JSON.stringify(value));
  return null;
}

/** نقطة استعادة: نسخة من التخزين تُؤخذ مرة واحدة في الجلسة قبل أول كتابة */
const RESTORE_KEY = "restorePoint";

/**
 * أكبرُ ما تُؤخذ له نقطةُ استعادة.
 *
 * فالنقطةُ صورةٌ كاملة، فهي تُضاعف المحفوظ. وحدُّ المتصفّح نحو خمسة
 * ميغا، فدفاترُ فوق المليون وربع تملأ النصفَ وتملأ صورتُها النصفَ
 * الآخر — ثمّ يُخفق الحفظُ. والخادمُ اليومَ هو الدفاتر، و«استرداد من
 * الخادم» هو طريقُ الرجوع، فلا يُخاطَر بالحفظ لأجل صورةٍ ثانية.
 */
const RESTORE_MAX_BYTES = 1_250_000;

export function captureRestorePoint(): void {
  try {
    if (sessionStorage.getItem("restorePointTaken")) return;
    const snapshot: Record<string, string> = {};
    let bytes = 0;
    for (const key of Object.values(KEYS)) {
      const value = localStorage.getItem(key);
      if (value) {
        snapshot[key] = value;
        bytes += value.length;
      }
    }
    if (Object.keys(snapshot).length === 0) return;
    /*
      ولا تُؤخذ ناقصةً: صورةٌ فيها بعضُ المجموعات واستُعيدت خلطت قديماً
      بجديد. فإمّا كاملةً وإمّا لا شيء.
    */
    if (bytes > RESTORE_MAX_BYTES) {
      localStorage.removeItem(RESTORE_KEY);
      sessionStorage.setItem("restorePointTaken", "1");
      return;
    }
    localStorage.setItem(
      RESTORE_KEY,
      JSON.stringify({ at: new Date().toISOString(), snapshot })
    );
    sessionStorage.setItem("restorePointTaken", "1");
  } catch {
    // نقطة الاستعادة رفاهية — لا تُعطّل الحفظ إن تعذّرت
  }
}

export function readRestorePoint():
  | { at: string; keys: number; bytes: number }
  | null {
  try {
    const raw = localStorage.getItem(RESTORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: string; snapshot: Record<string, string> };
    return {
      at: parsed.at,
      keys: Object.keys(parsed.snapshot ?? {}).length,
      bytes: raw.length,
    };
  } catch {
    return null;
  }
}

/**
 * تُمحى نقطةُ الاستعادة فتُفرَّغ مساحتُها.
 *
 * وهي صورةٌ كاملةٌ من التخزين، فحجمُها حجمُ الدفاتر كلِّها. وكانت
 * الشاشةُ تعرض زرَّ الاستعادة وحدَه — وهو الخطر — ولا تعرض المحو وهو
 * السلامة. فطلب صاحبُ الشركة الحفظَ في ٥ نوفمبر ٢٠٢٦ فجاءه «تعذّر
 * الحفظ في التخزين المحلي»: دفاترُه ٢٫٦ ميغا والنقطةُ مثلُها، وحدُّ
 * المتصفّح خمسة. فصارت الحمايةُ سببَ الخلل الذي بُنيت لتمنعه.
 */
export function clearRestorePoint(): boolean {
  try {
    localStorage.removeItem(RESTORE_KEY);
    /* وتُؤخذ ثانيةً في الجلسة القادمة لا في هذه — فلا تُحذف ثمّ تُكتب فوراً */
    sessionStorage.setItem("restorePointTaken", "1");
    return true;
  } catch {
    return false;
  }
}

/** يعيد التخزين إلى نقطة الاستعادة. على المستدعي إعادة تحميل الصفحة بعدها */
export function applyRestorePoint(): boolean {
  try {
    const raw = localStorage.getItem(RESTORE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { snapshot: Record<string, string> };
    for (const [key, value] of Object.entries(parsed.snapshot ?? {})) {
      localStorage.setItem(key, value);
    }
    return true;
  } catch {
    return false;
  }
}

export function saveState(state: AppState): string | null {
  try {
    // نقطة استعادة قبل أول كتابة في الجلسة
    captureRestorePoint();

    const blocked = [
      writeArray(KEYS.movements, "الحركات", state.movements),
      writeArray(KEYS.projects, "المشاريع", state.projects),
      writeArray(KEYS.contractors, "العقود", state.contractors),
      writeArray(KEYS.materials, "المواد", state.materials),
      writeArray(KEYS.materialReceipts, "استلام المواد", state.materialReceipts),
      writeArray(KEYS.users, "المستخدمون", state.users),
      writeArray(KEYS.audit, "سجل التدقيق", state.audit),
      writeArray(KEYS.chart, "دليل الحسابات", state.chart),
      writeArray(KEYS.items, "البنود", state.items),
      writeArray(KEYS.payments, "طرق الدفع", state.payments),
      writeArray(KEYS.people, "الأشخاص", state.people),
      writeArray(KEYS.employees, "الموظفون", state.employees),
      writeArray(KEYS.attendance, "سجلات الحضور", state.attendance),
      writeArray(KEYS.payrollRuns, "مسيّرات الرواتب", state.payrollRuns),
      writeArray(KEYS.workItems, "بنود الأعمال", state.workItems),
      writeArray(KEYS.quotations, "عروض الأسعار", state.quotations),
      writeArray(KEYS.invoices, "الفواتير", state.invoices),
    ].filter(Boolean);

    localStorage.setItem(
      KEYS.openingBalances,
      JSON.stringify(state.openingBalances)
    );
    localStorage.setItem(KEYS.company, JSON.stringify(state.company));
    localStorage.setItem(KEYS.yearLocks, JSON.stringify(state.yearLocks));
    localStorage.setItem(
      KEYS.payrollSettings,
      JSON.stringify(state.payrollSettings)
    );

    if (blocked.length) {
      return `مُنع محو بيانات قائمة: ${blocked.join(" · ")}. لم تُحفظ هذه المجموعات فارغةً — أعد تحميل الصفحة لاستعادتها.`;
    }
    return null;
  } catch {
    return "تعذّر الحفظ في التخزين المحلي — قد تكون المساحة ممتلئة.";
  }
}

/* ------------------------------------------------------------------ */
/* النسخ الاحتياطي                                                     */
/* ------------------------------------------------------------------ */

export function exportBackup(state: AppState): string {
  return JSON.stringify(
    {
      app: "Theyab Accounting",
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function backupFileName(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `theyab-accounting-${now.getFullYear()}-${pad(
    now.getMonth() + 1
  )}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
}

/**
 * يسوّي بياناتٍ خاماً إلى حالة النظام.
 *
 * مصدر البيانات لا يغيّر شكلها: ملفُ نسخةٍ احتياطية، أو صفوفٌ من
 * قاعدة البيانات، أو تخزينُ المتصفّح — كلّها تمرّ من هنا. فما يقرؤه
 * الخادم هو نفسه ما يقرؤه المتصفّح حرفاً بحرف، ولا يظهر فرقٌ بينهما
 * لأن أحدهما سوّى والآخر لم يسوِّ.
 */
export function normalizeState(raw: unknown): AppState {
  const data = (raw ?? {}) as Record<string, unknown>;
  const state = emptyState();
  if (Array.isArray(data.movements))
    state.movements = data.movements.map(migrateMovement);
  if (Array.isArray(data.messages))
    state.messages = data.messages.map(migrateMessage);
  if (Array.isArray(data.parties))
    state.parties = data.parties.map(migrateParty);
  if (Array.isArray(data.minutes))
    state.minutes = data.minutes.map(migrateMinute);
  if (Array.isArray(data.projects))
    state.projects = data.projects.map(migrateProject);
  if (Array.isArray(data.contractors))
    state.contractors = data.contractors.map(migrateContractor);
  state.openingBalances = migrateOpeningBalances(data.openingBalances);
  if (Array.isArray(data.materials))
    state.materials = data.materials.map(migrateMaterial);
  if (Array.isArray(data.materialReceipts))
    state.materialReceipts = data.materialReceipts.map(migrateReceipt);
  if (data.company) state.company = migrateCompany(data.company);
  if (Array.isArray(data.users)) state.users = data.users.map(migrateUser);
  state.audit = migrateAudit(data.audit);
  state.yearLocks = migrateYearLocks(data.yearLocks);
  state.chart = migrateChart(data.chart);
  state.items = migrateItems(data.items);
  state.payments = migratePayments(data.payments);
  state.people = migratePeople(data.people);
  if (Array.isArray(data.employees))
    state.employees = data.employees.map(migrateEmployee);
  state.attendance = migrateAttendance(data.attendance);
  state.payrollRuns = migratePayrollRuns(data.payrollRuns);
  state.payrollSettings = migratePayrollSettings(data.payrollSettings);
  state.workItems = migrateWorkItems(data.workItems);
  state.quotations = migrateQuotations(data.quotations);
  state.invoices = migrateInvoices(data.invoices);

  return state;
}

/** نسخة احتياطية من ملف — تُسوّى بنفس المسوّي */
export function parseBackup(text: string): AppState {
  const parsed = JSON.parse(text) as Record<string, unknown>;
  const data = parsed.data ?? parsed;
  if (!data || typeof data !== "object") {
    throw new Error("الملف لا يحتوي على بيانات صالحة");
  }
  return normalizeState(data);
}
