/**
 * قالب عقد المقاول.
 *
 * البنود منقولة حرفياً من عقود الشركة المبرمة (عقدا هيكل أسود 2025).
 * لم تُعدَّل صياغتها — الصياغة القانونية ليست مجالاً للاجتهاد البرمجي.
 * القالب نقطة بداية فقط: كل عقد يرث نسخة منه ثم تُحرَّر كما يقتضي.
 */

import { ContractClause, SheetClauseEdit } from "./storage";

/** بندُ قالبٍ مطبوع: مفتاحُه ثابتٌ لا يتغيّر، فعليه تُعلَّق تعديلاتُ الورقة */
export type SheetTemplateClause = { key: string; title: string; body: string };

export const DOCUMENT_TYPES = ["عقد", "ملحق عقد"];

/** البنود الفنية — أعمال الهيكل الأسود */
export const DEFAULT_CLAUSES: Omit<ContractClause, "id">[] = [
  {
    title: "أعمال الشدة الخشبية",
    body: "يقوم الطرف الأول بتوفير الخشب لكافة القسيمة وفي حال وجود أي ميول أو تعشيش في الأعمدة تكون على مسؤولية الطرف الثاني ويكون الصب في درجة حرارة مناسبة ورش جميع الأخشاب بالماء قبل الصب و يتم استخدام الهزازات عند الصب و تأكيس وتربيع الأعمدة في كل مرحلة من مراحل البناء وذلك حسب المخطط.",
  },
  {
    title: "أعمال الصب",
    body: "يلتزم الطرف الاول بتوريد الخرسانة فقط ويتولى الطرف الثاني أعمال الصب حسب أصول الصنعة كما يلتزم بتوفير كرينات الصب والهزازات الميكانيكية والفرمجة حتى تتلاشى أي أخطاء أثناء الصب.",
  },
  {
    title: "أعمال التسليح",
    body: "يلتزم الطرف الأول بتوفير الحديد للقسيمة و يلتزم الطرف الثاني بأعمال حديد التسليح من القص — الطعج — الفرش — التربيط (اللازم حسب المخطط) كما يقوم بتوفير السيم و المسامير والخيط و الوايرات.",
  },
  {
    title: "أعمال البناء",
    body: "يكون الطابوق الداخلي من نوع أسود، والطابوق الخارجي طابوق ابيض عازل حراري حسب مقاسات المخطط وتعليمات المهندس المشرف، مع تقيد الطرف الثاني بالأبعاد المعمارية وحسب ما ورد في مخططات البناء وكل ما يلزم من تكحيل حسب أصول المصنعية الممتازة حيث لا يتعارض العمل مع اعمال الكهرباء والصحي والتكييف و التهوية.",
  },
];

/** الالتزامات والمواصفات الفنية — البند الثاني */
export const DEFAULT_OBLIGATIONS: string[] = [
  "جميع الأخطاء بالعمل و سوء المصنعية يكسر و يعاد على حساب الطرف الثاني.",
  "يلتزم الطرف الثاني المحافظة على تمديدات السباكة و الكهرباء و الصحي و التكييف والتهوية وجميع الأعمال الموجود بالمشروع.",
  "يلتزم الطرف الثاني بالمحافظة على جميع أغراض الطرف الأول الموجودة بالقسيمة من أخشاب و حديد و خزانات و جاكات و أي أغراض اخرى تخص الطرف الأول لغاية انتهاء اعمال الهيكل الاسود (بأستثناء السرقة).",
  "يتم عمل جدول حضور و انصراف و ملاحظات اسبوعيا ويتم توقيعه من الطرف الثاني بمجريات الاسبوع ويكون هو المرجع للحضور و الانصراف اليومي.",
];

/** التمهيد — يُستكمل ببيانات القسيمة والرخصة */
export const preambleTemplate = (fields: {
  buildingDescription: string;
  area: string;
  block: string;
  plot: string;
  licenseNumber: string;
}) =>
  `لما كان الطرف الأول يرغب في أعمال بناء هيكل أسود للقسيمة مكونة من (${
    fields.buildingDescription || "…"
  }) على موجب المخطط المعماري المرخص من البلدية رقم الرخصة ${
    fields.licenseNumber || "…"
  } المخصصة له في منطقة ${fields.area || "…"} قطعة ${fields.block || "…"} — قسيمة ${
    fields.plot || "…"
  } من أعمال النجارة و الحدادة و البناء وهما بكامل أهليتهما القانونية على إبرام هذا العقد على النحو التالي:`;

/**
 * شرطُ سقف الغرامات، أو نفيُه.
 *
 * فالسقفُ صفراً يعني «بلا حدٍّ أعلى» — شرطٌ يُتَّفق عليه ويُطبع نصّاً
 * صريحاً، لا «ألّا يتعدى ٠٪» وهي جملةٌ تُلغي الغرامةَ كلَّها بظاهرها.
 */
export const penaltyCapPhrase = (
  maxPenaltyPercent: number,
  subject: string,
  of: string,
  standalone = false
) =>
  maxPenaltyPercent > 0
    ? `${standalone ? "" : "، "}على ألا يتعدى ${subject} عن ${maxPenaltyPercent}% ${of}`
    : `${standalone ? "" : "، "}ولا حدَّ أعلى لـ${subject}`;

/** البنود الختامية الثابتة — تُبنى من أرقام العقد */
export function closingClauses(fields: {
  durationDays: number;
  delayPenaltyPerDay: number;
  maxPenaltyPercent: number;
  terminationAfterDays: number;
  warrantyYears: number;
}): SheetTemplateClause[] {
  return [
    {
      key: "closing.duration",
      title: "مدة العقد",
      body: `يلتزم الطرف الثاني بتسليم جميع أعمال الهيكل الأسود للقسيمة بالكامل حسب المخطط والمهندس الاستشاري في مدة أقصاها ${fields.durationDays} يوماً من تاريخ توقيع العقد.`,
    },
    {
      key: "closing.delay",
      title: "التأخير",
      body: `يخصم الطرف الأول مبلغاً وقدره (${fields.delayPenaltyPerDay}) فقط لا غير عن كل يوم تأخير${penaltyCapPhrase(fields.maxPenaltyPercent, "مبلغ الغرامات", "من قيمة العقد")}.\nفي حالة التأخير عن العمل بالموقع لمدة ${fields.terminationAfterDays} أيام بدون سبب وجيه يتم فسخ العقد تلقائياً ويتم إحضار مقاول آخر من قبل الطرف الأول.\nيتم إلتزام الطرف الثاني بالسيفتي و الحرص على العمالة وعدم الأستهتار بموقع العمل والجدية و الحرص على السلامة الكاملة للعمالة.`,
    },
    {
      key: "closing.warranty",
      title: "الكفالة",
      body: `كفالة الهيكل الأسود ${fields.warrantyYears} سنوات من تاريخ تسليم اخر دفعة مؤرخة بالعقد.`,
    },
    {
      key: "closing.law",
      title: "القانون الواجب التطبيق",
      body: "تسري أحكام قوانين دولة الكويت وذلك فيما لم يرد بشأنه نص في هذا العقد، وفي حالة حدوث أي نزاع بين الطرفين لا قدر الله يتعلق بتنفيذ هذا العقد أو بتفسير فإن جميع محاكم الكويت بأنواعها ودرجاتها تكون هي المختصة بنظر هذه المنازعات.",
    },
  ];
}

export const DEFAULT_NOTES = "حرر هذا العقد من نسختين استلم كل طرف نسخة للعمل بها.";

/* ------------------------------------------------------------------ */
/* عقد العميل                                                          */
/*                                                                     */
/* منقول حرفياً من عقد عواطف القرطاس المبرم في 17/06/2026 — «عقد تشطيب  */
/* بالكامل». الفرق عن عقد المقاول أن الشركة هي المنفّذة والطرف الثاني   */
/* هو المالك الذي يدفع، فاتجاه الدفعات معكوس والالتزامات مختلفة.        */
/* ------------------------------------------------------------------ */

/**
 * تمهيد عقد العميل — بنصّ عقد عواطف القرطاس المبرم حرفياً.
 *
 * لا يُعاد صوغه: العقد مراجَع قانونياً، وتغيير كلمة فيه يغيّر أثره.
 * المتغيّر هو بيانات القسيمة وحدها.
 */
export const clientPreambleTemplate = (fields: {
  scope: string;
  area: string;
  block: string;
  plot: string;
  buildingDescription: string;
}) =>
  `لما كان الطرف الثاني يرغب في ${fields.scope || "بناء الهيكل الأسود والتشطيب"} للقسيمة المخصصة له في (${
    fields.area || "…"
  } قطعة ${fields.block || "…"} قسيمة ${fields.plot || "…"}) المكونة من(${
    fields.buildingDescription || "…"
  }) وحيث أن الطرف الأول شركة متخصصة في البناء، لذا تلاقت رغبة الطرفين وهما بكامل أهليتهما القانونية على إبرام هذا العقد على النحو التالي:`;

/** البند «أولاً» — بنصّه في العقد المبرم */
export const CLIENT_FIRST_CLAUSE =
  "التمهيد السابق جزء لا يتجزأ من العقد ومتمماً لبنوده وكذلك أية مراسلات أخرى تتم بين الطرفين سواء عن طريق الرسائل النصيّة أو الواتساب وذلك لسرعة وسهولة اتخاذ القرارات.";

/** البند الخامس — التزامات الطرف الأول (الشركة) */
export const CLIENT_FIRST_PARTY_DUTIES: string[] = [
  "تنفيذ جميع الأعمال المذكورة حسب المواصفات والمخططات المعتمدة من البلدية.",
  "تنفيذ الواجهة حسب المخططات المرخصة.",
  "تنفيذ الأعمال خلال مدة العقد المحددة.",
  "الإشراف على أعمال الموردين من جهة الطرف الثاني.",
];

/** البند السادس — التزامات الطرف الثاني (المالك) */
export const CLIENT_SECOND_PARTY_DUTIES: string[] = [
  "الالتزام ببنود العقد من حيث الالتزام بالدفعات وصرف الدفعات المستحقة للطرف الأول حسب مراحل العمل مسبقاً.",
  "يكون الطرف الثاني هو المسؤول عن تأخير اتخاذ قراره في الأمور الفنية ذات العلاقة المباشرة في إنجاز سير العمل وتضاف هذه الفترة إلى مدة العقد (يستثنى من ذلك الأمور الغير ممكن تنفيذها فنياً).",
  "في حال عمل أي تعديلات على المخططات المعمارية أو الإنشائية أو المباني أو الواجهات بعد ترخيص المخططات من البلدية من قبل الطرف الثاني يحق للطرف الأول المطالبة بزيادة على قيمة العقد ومدة العقد بما يتناسب مع التعديلات المطلوبة.",
  "المواد المدعومة تكون لصالح الطرف الأول ويقوم الطرف الثاني بدفع الرسوم للجهات الحكومية.",
  "في حال ارتفاع أسعار المواد سواء المدعوم أو الحر، سيكون الطرف الثاني هو المسؤول عن هذا الارتفاع ويقوم بدفع القيمة الإضافية.",
];

/** البنود الختامية لعقد العميل — تُبنى من أرقامه */
export function clientClosingClauses(fields: {
  durationDays: number;
  delayPenaltyPerDay: number;
  maxPenaltyPercent: number;
  terminationAfterDays: number;
  terminationPenalty: number;
  warrantyYears: number;
}): SheetTemplateClause[] {
  return [
    {
      key: "closing.penalty",
      title: "الشروط الجزائية",
      body: `في حال تأخر الطرف الأول في تنفيذ الأعمال عن مدة العقد المحددة يقوم بدفع شرط جزائي يومياً للطرف الثاني ويقدر بقيمة ${fields.delayPenaltyPerDay} دنانير كويتية لا غير، ${penaltyCapPhrase(fields.maxPenaltyPercent, "مجموع الخصومات", "من إجمالي قيمة العقد الأساسية", true)}.
في حال توقف الطرف الثاني عن سداد الدفعات أو التأخر في تسليمها للطرف الأول خلال مدة أقصاها ${fields.terminationAfterDays} أيام من تاريخ استحقاق الدفعة، يحق للطرف الأول إيقاف العمل في المشروع ولا يتحمل أيّة غرامات تأخير، ويكون الطرف الثاني وحده المسؤول عن هذا التأخير بالإضافة إلى أحقية الطرف الأول في المطالبة بالتعويض عن أيّة أضرار قد تلحق به نتيجة إخلال الطرف الثاني بالتزاماته التعاقدية المترتبة على التأخير والمطالبة في تمديد مدة العقد بمدة متساوية مع التأخير ودون أي اعتراض من الطرف الثاني.
في حال قرر أحد الطرفين فسخ هذا العقد، يقوم بدفع مبلغ وقدره ${fields.terminationPenalty === 5000 ? "5 آلاف" : fields.terminationPenalty} دينار لا غير للطرف الآخر.`,
    },
    {
      key: "closing.general",
      title: "شروط عامة",
      body: `يلتزم الطرف الثاني ويتعهد بأن يكتب عنوانه في الكويت كاملاً وتعتبر جميع المراسلات والاخطارات والإعلانات القضائية التي توجه إليه على هذا العنوان بمثابة إعلان صحيح قانونياً وعليه أن يخطر الطرف الأول بكل تغيير يحصل في هذا العنوان سواء حصل التغيير قبل أو بعد توقيع العقد، ولا يؤخذ بهذا التغيير إلا بعد إخطار الطرف الأول كتابياً، وما لم يتم هذا الإخطار تعتبر جميع المراسلات والإخطارات والإعلانات القضائية المرسلة إليه على عنوانه القديم صحيحة ونافذة.
يقر الطرف الثاني بعلمه بتوقف الأعمال من قبل الطرف الأول في خلال فترات العطل الرسمية والأعياد، على ألا تحتسب هذه الأيام من ضمن المدة المتفق عليها في هذا العقد.`,
    },
    {
      key: "closing.ads",
      title: "الدعاية والإعلان",
      body: "يسمح الطرف الثاني للطرف الأول باستخدام الرسومات والصور ومقاطع الفيديو لمراحل تنفيذ الأعمال بأعمال الدعاية والإعلان الخاصة بالطرف الأول، سواء كانت مرئية أو مسموعة وغيرهم، على أن يقتصر ذلك خلال فترة تنفيذ الأعمال وحتى تسليم القسيمة للطرف الثاني، مع إمكانية عدم ذكر هوية الطرف الثاني في الإعلان.",
    },
    {
      key: "closing.warranty",
      title: "الكفالة",
      body: `كفالة الهيكل الأسود ${fields.warrantyYears} سنوات.`,
    },
    {
      key: "closing.rulings",
      title: "الأحكام",
      body: "تسري أحكام دولة الكويت وذلك فيما لم يرد بشأنه نص في هذا العقد وفي حالة حدوث أي نزاع بين الطرفين لا قدر الله يتعلق بالتنفيذ أو بتفسير هذا العقد فإن جميع محاكم الكويت بأنواعها ودرجاتها تكون هي المختصة بالنظر في هذه النزاعات.",
    },
    {
      key: "closing.contract",
      title: "العقد",
      body: "حرر من هذا العقد نسختين استلم كل طرف نسخة للعمل بها.",
    },
  ];
}

/** القيم الرقمية من عقد العميل المبرم */
export const CLIENT_CONTRACT_DEFAULTS = {
  durationDays: 365,
  delayPenaltyPerDay: 10,
  maxPenaltyPercent: 10,
  terminationAfterDays: 10,
  terminationPenalty: 5000,
  warrantyYears: 5,
};

/** نص مدة العقد كما في عقد العميل */
export const clientDurationClause = (durationDays: number) =>
  `مدة العقد ${Math.round(
    durationDays / 30
  )} شهر (${durationDays} يوم عمل)، ولا تحتسب أيام العطل والراحة والإجازات الرسمية والأعياد وأي ظروف قاهرة تلزم عدم العمل من قبل الحكومة أو الظروف المناخية القاسية.`;

/** القيم الرقمية الافتراضية، من العقود المبرمة */
export const CONTRACT_DEFAULTS = {
  durationDays: 90,
  delayPenaltyPerDay: 25,
  maxPenaltyPercent: 5,
  terminationAfterDays: 6,
  warrantyYears: 5,
};

/* ------------------------------------------------------------------ */
/* مخطَّطُ الورقة                                                       */
/*                                                                     */
/* كانت بنودُ القالب تُطبع ولا تُرى: التمهيدُ الثابتُ والختاميةُ         */
/* الأربعةُ في عقد المقاول، و«أولاً» والمدّةُ والتزاماتُ الشركة          */
/* والختاميةُ الستّةُ في عقد العميل — نصوصٌ لا موضعَ لها في النموذج،     */
/* فمن أراد بنداً لا يناسبه عقدَه لم يجد إلّا أن يطبع الورقةَ ويشطب.    */
/*                                                                     */
/* وهذا المخطَّطُ يسرد ما يُطبع بترتيب طباعته: النصّيَّ منه يُحرَّر       */
/* ويُخفى، والبيانيَّ يُدلّ على قسمه في النموذج. وترتيبُ المفاتيح هنا    */
/* هو ترتيبُ الورقة نفسُه — يحرسه db/check-sheet-outline.mjs.          */
/* ------------------------------------------------------------------ */

/** عقدُ العميل يرقّم بنوده بالعربية كما في العقد المبرم */
export const CLIENT_ORDINALS = [
  "",
  "أولاً",
  "ثانياً",
  "ثالثاً",
  "رابعاً",
  "خامساً",
  "سادساً",
  "سابعاً",
  "ثامناً",
  "تاسعاً",
  "عاشراً",
  "الحادي عشرة",
  "الثاني عشر",
  "الثالث عشر",
  "الرابع عشر",
];

/** صفٌّ في المخطَّط */
export type OutlineRow = {
  key: string;
  /** العنوانُ كما يُطبع */
  title: string;
  /** النصُّ المحلول — للنصّيّ وحدَه */
  body: string;
  /** نصّيٌّ يُحرَّر هنا، أو بيانيٌّ له قسمُه */
  kind: "text" | "data";
  /** «البند ٣» أو «ثالثاً» — وفارغٌ لما لا يُرقَّم */
  label: string;
  hidden: boolean;
  /** حُرِّر نصُّه، فلا يتبع أرقامَ العقد بعدها */
  edited: boolean;
  /** للبيانيّ: أين يُحرَّر */
  where?: string;
  /** للبيانيّ: كم سطراً فيه الآن */
  count?: number;
};

/** تعديلُ بندٍ بمفتاحه، إن كان */
export const clauseEdit = (edits: SheetClauseEdit[], key: string) =>
  edits.find((e) => e.key === key);

/** هل يُطبع؟ — وما لم يُحرَّر يُطبع */
export const clauseShown = (edits: SheetClauseEdit[], key: string) =>
  clauseEdit(edits, key)?.hidden !== true;

/**
 * نصُّ البند بعد التعديل.
 *
 * والفراغُ ليس تعديلاً: من مسح النصَّ كلَّه أراد إخفاءَه لا تفريغَه،
 * فيرجع نصُّ القالب ويبقى له زرُّ الإخفاء.
 */
export const clauseText = (
  edits: SheetClauseEdit[],
  key: string,
  title: string,
  body: string
) => {
  const e = clauseEdit(edits, key);
  return {
    title: e && e.title ? e.title : title,
    body: e && e.body ? e.body : body,
  };
};

/** نصُّ البند الأول في عقد المقاول — «التمهيد جزء لا يتجزأ» */
export const PREAMBLE_CLAUSE_BODY =
  "التمهيد المتقدم السابق جزءا لا يتجزأ من العقد ومتمما لبنوده وكذلك أية مراسلات أخرى تتم بين الطرفين.";

/** التزاماتُ الشركة القالبيّة في عقد العميل، سطراً سطراً */
export const CLIENT_FIRST_DUTIES_BODY = CLIENT_FIRST_PARTY_DUTIES.join("\n");

export function sheetOutline(input: {
  isClient: boolean;
  isAddendum: boolean;
  edits: SheetClauseEdit[];
  numbers: {
    durationDays: number;
    delayPenaltyPerDay: number;
    maxPenaltyPercent: number;
    terminationAfterDays: number;
    warrantyYears: number;
  };
  counts: {
    clauses: number;
    firstDuties: number;
    obligations: number;
    amendedTerms: number;
    works: number;
    installments: number;
  };
  hasPreamble: boolean;
  hasNotes: boolean;
}): OutlineRow[] {
  const { isClient, isAddendum, edits, numbers, counts } = input;
  const closing = isClient
    ? clientClosingClauses({
        ...numbers,
        terminationPenalty: CLIENT_CONTRACT_DEFAULTS.terminationPenalty,
      })
    : closingClauses(numbers);

  /* صفٌّ نصّيٌّ: نصُّه من القالب، وما حُرِّر منه يعلو عليه */
  const text = (key: string, title: string, body: string): OutlineRow => {
    const e = clauseEdit(edits, key);
    const t = clauseText(edits, key, title, body);
    return {
      key,
      title: t.title,
      body: t.body,
      kind: "text",
      label: "",
      hidden: e?.hidden === true,
      edited: Boolean(e && (e.body || e.title)),
    };
  };

  /* صفٌّ بيانيٌّ: لا يُحرَّر هنا بل في قسمه، ويُخفيه فراغُه */
  const data = (
    key: string,
    title: string,
    where: string,
    count: number
  ): OutlineRow => ({
    key,
    title,
    body: "",
    kind: "data",
    label: "",
    hidden: false,
    edited: false,
    where,
    count,
  });

  const rows: OutlineRow[] = [];
  /* ترقيمُ الصفوف: ما يُرقَّم في الورقة يُرقَّم هنا، وما خُفي لا يأخذ رقماً */
  const numbered = new Set<string>();

  rows.push({
    ...data("preamble", "تمهيد", "حقل «التمهيد»", input.hasPreamble ? 1 : 0),
    hidden: !input.hasPreamble,
  });

  if (isAddendum) {
    if (isClient) {
      rows.push({
        ...data("addendum.notes", "ملاحظةُ الملحق", "حقل «الملاحظات»", input.hasNotes ? 1 : 0),
        hidden: !input.hasNotes,
      });
    }
    rows.push({
      ...data(
        "amendedTerms",
        "البنود المعدَّلة بهذا الملحق",
        "قسم «البنود المعدَّلة»",
        counts.amendedTerms
      ),
      hidden: counts.amendedTerms === 0,
    });
    rows.push(
      data("installments", "جدول الدفعات", "قسم «الدفعات»", counts.installments)
    );
    return label(rows, numbered, isClient);
  }

  if (isClient) {
    rows.push(text("client.first", "", CLIENT_FIRST_CLAUSE));
    numbered.add("client.first");

    rows.push(data("value", "قيمة العقد", "حقل «الملاحظات» — سطرٌ لكلِّ نقطة", 1));
    numbered.add("value");

    rows.push(
      text("client.duration", "مدة العقد", clientDurationClause(numbers.durationDays))
    );
    numbered.add("client.duration");

    rows.push(
      data("works", "الأعمال والبنود المتفق عليها", "قسم «الدفعات»", counts.works)
    );
    numbered.add("works");

    rows.push(
      text(
        "client.firstDuties",
        "التزامات الطرف الأول (الشركة)",
        CLIENT_FIRST_DUTIES_BODY
      )
    );
    numbered.add("client.firstDuties");

    rows.push({
      ...data(
        "obligations",
        "التزامات الطرف الثاني (المالك)",
        "قسم «التزامات الطرف الثاني»",
        counts.obligations
      ),
      hidden: counts.obligations === 0,
    });
    numbered.add("obligations");
  } else {
    rows.push(text("fixed.preamble", "التمهيد", PREAMBLE_CLAUSE_BODY));
    numbered.add("fixed.preamble");

    rows.push(
      data("clauses", "البنود الفنية", "قسم «البنود الفنية»", counts.clauses)
    );

    rows.push({
      ...data(
        "firstDuties",
        "التزامات الطرف الأول",
        "قسم «التزامات الطرف الأول»",
        counts.firstDuties
      ),
      hidden: counts.firstDuties === 0,
    });
    numbered.add("firstDuties");

    rows.push({
      ...data(
        "obligations",
        "التزامات الطرف الثاني والمواصفات الفنية",
        "قسم «التزامات الطرف الثاني»",
        counts.obligations
      ),
      hidden: counts.obligations === 0,
    });
    numbered.add("obligations");

    rows.push(data("total", "السعر الإجمالي", "حقل «قيمة العقد» وقسم «الدفعات»", counts.installments));
    numbered.add("total");
  }

  for (const c of closing) {
    rows.push(text(c.key, c.title, c.body));
    numbered.add(c.key);
  }

  if (!isClient) {
    rows.push({
      ...data("notes", "ملاحظة", "حقل «الملاحظات»", input.hasNotes ? 1 : 0),
      hidden: !input.hasNotes,
    });
  }

  return label(rows, numbered, isClient);
}

/** الترقيمُ آخرَ شيء: فرقمُ البند يعرفه ترتيبُه بعد حذف المخفيّ */
function label(rows: OutlineRow[], numbered: Set<string>, isClient: boolean) {
  let no = 1;
  return rows.map((r) => {
    if (r.hidden || !numbered.has(r.key)) return r;
    const label = isClient
      ? `${CLIENT_ORDINALS[no] ?? no}`
      : `البند ${no}`;
    no += 1;
    return { ...r, label };
  });
}
