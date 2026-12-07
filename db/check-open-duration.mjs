/**
 * يفحص المدّةَ المفتوحة وسقفَ الغرامات المرفوع.
 *
 *   npm run check:open-duration
 *
 * عقدُ توريد الرخام ٤٠٠٧ وملحقُه ٤٠٠٧/١ (أرابكو) جاء بشرطين لا
 * يقبلهما النظام:
 *
 *   • **مدّةٌ لا تُحسب بتقويم.** «٦٠ يومَ عمل» غيرُ متّصلة: تجري حين
 *     يكون الحمّامُ جاهزاً للتركيب وتتوقّف حين لا يكون، والجاهزيةُ على
 *     استشاري المالك لا على الشركة ولا على المورّد. وكان النظامُ يحسب
 *     الانتهاءَ من تاريخ التوقيع ومدّةِ العقد، فعدّ المورّدَ متأخّراً
 *     ثلاثةَ أشهرٍ وعرض عليه شرطاً جزائيّاً قدرُه ٤١٨ ديناراً لم
 *     يستحقّه أحد.
 *
 *   • **غرامةٌ بلا سقف.** أسقط الملحقُ حدَّ الغرامات، وأكّدته الإدارةُ
 *     الهندسية: «لم تتوصّل الأطراف إلى اتفاق لوجود سقف». وكان الصفرُ
 *     يُقرأ في الهجرة غياباً فيُعاد إلى ٥٪ — فيُطبع في العقد سقفٌ لم
 *     يُتَّفق عليه، وتُقطع المطالبةُ عنده.
 *
 * وأربعةٌ تُحرس:
 *   ١) للمدّة المفتوحة مكانٌ يُحفظ فيه، ولا تُفتح إلّا بإعلان.
 *   ٢) ولا يُحسب لها انتهاءٌ ولا تأخّرٌ ولا شرطٌ جزائيّ — والتاريخُ
 *      المحرَّر يعلو عليها، فمن كتبه رأى الموقع.
 *   ٣) وصفرُ السقف يُحفظ، والغيابُ يُملأ من القالب — وهما ضدّان.
 *   ٤) ويُطبع في الورقة نصّاً صريحاً، لا «ألّا يتعدى ٠٪».
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createJiti } from "jiti";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");

let bad = 0;
const check = (label, ok, detail = "") => {
  if (!ok) bad++;
  console.log(`  ${ok ? "✓" : "✗"} ${label}${detail ? " — " + detail : ""}`);
};

const read = (rel) =>
  fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");

const page = read("app/page.tsx");
const store = read("lib/storage.ts");

const jiti = createJiti(import.meta.url);
const { contractEnd, contractDuration } = await jiti.import(
  "../lib/contract-dates.ts"
);
const { closingClauses, clientClosingClauses, penaltyCapPhrase } =
  await jiti.import("../lib/contract-template.ts");
const { parseBackup } = await jiti.import("../lib/storage.ts");

/** عقدُ أرابكو بشرطيه، كما هو في الدفاتر */
const base = {
  id: "c1",
  documentType: "عقد",
  counterpartyType: "مقاول",
  contractNumber: "4007",
  contractDate: "2026-06-07",
  name: "شركة أرابكو لتشطيب المباني",
  project: "شاليه الدكتور بهاء السليمي",
  contractValue: 4180,
  durationDays: 90,
  delayPenaltyPerDay: 50,
  maxPenaltyPercent: 10,
  terminationAfterDays: 6,
  warrantyYears: 5,
  durationOpen: false,
  installments: [],
  clauses: [],
  firstPartyObligations: [],
  obligations: [],
  amendedTerms: [],
  sheetClauses: [],
  notes: "",
  preamble: "",
};
const TODAY = "2026-12-07";

/* ------------------------------------------------------------------ */
console.log("\nللمدّة المفتوحة مكانٌ يُحفظ فيه:\n");

check("في صورة العقد", /\n  durationOpen: boolean;/.test(store));
check(
  "وفي الهجرة",
  /durationOpen: c\.durationOpen === true,/.test(store),
  "وما لا تعرفه الهجرةُ لا يُرفع"
);
{
  const one = parseBackup(
    JSON.stringify({ contractors: [{ ...base, durationOpen: undefined }] })
  );
  check(
    "ولا تُفتح إلّا بإعلان",
    one.contractors[0].durationOpen === false,
    "فالعقودُ كلُّها قبل اليوم محسوبةُ المدّة"
  );
}

/* ------------------------------------------------------------------ */
console.log("\nولا يُحسب لها انتهاءٌ ولا غرامة:\n");

{
  const closed = contractDuration(base, [base], TODAY);
  check(
    "والمحسوبةُ تُحسب — فالعلّةُ ليست في الحساب",
    closed.status === "انتهت" && closed.lateDays === 93 && closed.penalty === 418,
    `${closed.status} · ${closed.lateDays} يوماً · ${closed.penalty}`
  );
}
{
  const open = { ...base, durationOpen: true };
  const d = contractDuration(open, [open], TODAY);
  check("المفتوحةُ بلا تاريخ", contractEnd(open, [open]).date === "");
  check("ومصدرُها «غير معروف»", contractEnd(open, [open]).source === "غير معروف");
  check("وحالُها «غير معروفة»", d.status === "غير معروفة");
  check("ولا تأخّرَ لها", d.lateDays === 0);
  check(
    "ولا شرطَ جزائيّاً عليها",
    d.penalty === 0 && d.penaltyAgainst === "—",
    "وكان يُعرض على المورّد ٤١٨ ديناراً لم يستحقّها أحد"
  );
}
{
  const hand = { ...base, durationOpen: true, expectedEndDate: "2027-02-18" };
  check(
    "والتاريخُ المحرَّر يعلو عليها",
    contractEnd(hand, [hand]).date === "2027-02-18" &&
      contractEnd(hand, [hand]).source === "محرَّر",
    "فمن كتبه رأى الموقع"
  );
}
check(
  "وسببُها يُقرأ في شاشة المدد",
  /مدّة مفتوحة — \{r\.contract\.durationNote \|\| "بلا بيان"\}/.test(page),
  "وإلّا ظُنَّ العقدُ ناقصَ البيانات فأُعيدت له مدّة"
);
check(
  "ولا تُحفظ بلا بيان",
  /durationOpen && !form\.durationNote\.trim\(\),/.test(page),
  "فمدّةٌ مفتوحةٌ بلا سببٍ تُقرأ إهمالاً لا شرطاً"
);
check(
  "ولها مفتاحٌ في النموذج",
  /checked=\{durationOpen\}/.test(page) &&
    /المدّة مفتوحة — لا تُحسب بتقويم/.test(page)
);
check("وتُصفَّر عند إنشاء عقدٍ جديد", /setDurationOpen\(false\);/.test(page));
check(
  "وتُحمَّل عند التعديل",
  /setDurationOpen\(c\.durationOpen === true\);/.test(page)
);

/* ------------------------------------------------------------------ */
console.log("\nوصفرُ السقف إرادةٌ لا غياب:\n");

{
  const zero = parseBackup(
    JSON.stringify({ contractors: [{ ...base, maxPenaltyPercent: 0 }] })
  );
  check(
    "الصفرُ يُحفظ",
    zero.contractors[0].maxPenaltyPercent === 0,
    "وكان يُعاد إلى ٥٪، فيُطبع سقفٌ لم يُتّفق عليه"
  );
  const gone = parseBackup(
    JSON.stringify({ contractors: [{ ...base, maxPenaltyPercent: undefined }] })
  );
  check(
    "والغيابُ يُملأ من القالب",
    gone.contractors[0].maxPenaltyPercent === 5,
    "فعقدٌ قديمٌ بلا شرطٍ رقميٍّ لا يُفتح سقفُه بأثرٍ رجعيّ"
  );
  const text = parseBackup(
    JSON.stringify({ contractors: [{ ...base, maxPenaltyPercent: "0" }] })
  );
  check("والصفرُ نصّاً صفرٌ", text.contractors[0].maxPenaltyPercent === 0);
}
{
  const open = { ...base, maxPenaltyPercent: 0, durationOpen: false };
  const d = contractDuration(open, [open], TODAY);
  check(
    "والمطالبةُ لا تُقطع عند حدّ",
    d.penalty === 4650,
    `٩٣ يوماً × ٥٠ = ${d.penalty}`
  );
}
check(
  "وبيانُه في النموذج",
  /حدُّ الغرامات <b>صفراً<\/b> = بلا سقف/.test(page),
  "فلا يكتب صفراً ويظنّه لم يُحفظ"
);

/* ------------------------------------------------------------------ */
console.log("\nويُطبع في الورقة نصّاً صريحاً:\n");

const nums = (maxPenaltyPercent) => ({
  durationDays: 90,
  delayPenaltyPerDay: 50,
  maxPenaltyPercent,
  terminationAfterDays: 6,
  terminationPenalty: 5000,
  warrantyYears: 5,
});
for (const [name, fn] of [
  ["عقد المقاول", closingClauses],
  ["عقد العميل", clientClosingClauses],
]) {
  const capped = fn(nums(10))
    .map((c) => c.body)
    .join("\n");
  const free = fn(nums(0))
    .map((c) => c.body)
    .join("\n");
  check(`${name}: السقفُ يُطبع متى كان`, capped.includes("10%"));
  check(
    `${name}: ونفيُه يُطبع نصّاً`,
    free.includes("ولا حدَّ أعلى") && !free.includes("0%"),
    "و«ألّا يتعدى ٠٪» تُلغي الغرامةَ كلَّها بظاهرها"
  );
}
check(
  "والعبارةُ من موضعٍ واحد",
  typeof penaltyCapPhrase === "function",
  "فنسختان تختلفان"
);

console.log(
  bad === 0
    ? "\n✓ مدّةٌ لا تُحسب لا تُغرَّم، وسقفٌ رُفع لا يُعاد"
    : `\n✗ ${bad} فحصاً أخفق`
);
process.exit(bad === 0 ? 0 : 1);
