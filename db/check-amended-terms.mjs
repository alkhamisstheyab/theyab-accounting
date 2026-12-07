/**
 * يفحص بنودَ الملحق المعدَّلة.
 *
 *   npm run check:amended
 *
 * بُني نموذجُ «ملحق عقد» على أنّه يزيد مالاً: فأُغلقت فيه البنودُ
 * الفنيّة والالتزاماتُ والمدّة، ولم يبقَ لشرطٍ معدَّلٍ موضعٌ إلّا
 * «الملاحظات» — سطرٌ لا يُرقَّم ولا يُطبع في بند.
 *
 * ثمّ جاء ملحقُ العقد ٤٠٠٧ (أرابكو، ٢٩ نوفمبر ٢٠٢٦) يغيّر شروطاً لا
 * مالاً وحدَه: سعرُ المتر من ٦ إلى ٧.٥، والاستلامُ بالتأكيس والتربيع
 * بدلاً من القدّة والخيط، وقصُّ زوايا الروشنات بـ٤٥ درجة، وبندُ الكيل
 * صار «بسعر السوق» بعد أن كان مثبَّتاً. ثلاثةُ شروطٍ يُحتجّ بها يوم
 * الخلاف، لا موضعَ لها.
 *
 * وخمسةٌ تُحرس هنا:
 *   ١) للحقل مكانٌ في الصورة وفي الهجرة — وإلّا كُتب ولم يُحفظ.
 *   ٢) وهو للملحق وحدَه، والعقدُ الأصل يُفرَّغ منه.
 *   ٣) ويُطبع في ورقة الملحق تحت بندٍ مرقَّم.
 *   ٤) وملحقٌ لم يعدّل شرطاً لا يُطبع له عنوانٌ فارغ.
 *   ٥) والقوائمُ كلُّها تُصفَّر عند إنشاء عقدٍ جديد — فقائمةٌ تُحمَّل
 *      ولا تُصفَّر تُسرّب التزامَ عقدٍ إلى عقدٍ آخر.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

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

/* ------------------------------------------------------------------ */
console.log("\nللحقل مكانٌ يُحفظ فيه:\n");

check("في صورة العقد", /\n  amendedTerms: string\[\];/.test(store));
check(
  "وفي الهجرة — وما لا تعرفه الهجرةُ لا يُرفع",
  /amendedTerms: Array\.isArray\(c\.amendedTerms\)/.test(store),
  "وقعت مثلُها في المكافآت: كُتبت في الشاشة ولم تُحفظ"
);
check(
  "ويرجع فارغاً لا معطوباً",
  /amendedTerms: Array\.isArray\(c\.amendedTerms\)\s*\n\s*\? \(c\.amendedTerms as unknown\[\]\)\.map\(\(o\) => str\(o\)\)\.filter\(Boolean\)\s*\n\s*: \[\],/.test(
    store
  ),
  "فعقدٌ قديمٌ لا حقلَ فيه يُفتح ولا يسقط"
);
check(
  "ولا افتراضَ له",
  !/amendedTerms:[^\n]*DEFAULT/.test(store),
  "فالملحقُ الذي لم يعدّل شرطاً لا تُزرع له بنود"
);

/* ------------------------------------------------------------------ */
console.log("\nوهو للملحق وحدَه:\n");

check("له حالتُه", /const \[amendedTerms, setAmendedTerms\] = useState<string\[\]>\(\[\]\);/.test(page));
check(
  "ويُملأ عند فتح الملحق للتعديل",
  /setAmendedTerms\(\[\.\.\.\(c\.amendedTerms \?\? \[\]\)\]\)/.test(page)
);
check(
  "ويُحفظ للملحق ويُفرَّغ من العقد الأصل",
  /amendedTerms: isAddendum \? \[\.\.\.amendedTerms\] : \[\],/.test(page),
  "وهو عكسُ الالتزامات — تلك للأصل وهذه للملحق"
);
check(
  "وقائمتُه لا تظهر إلّا في الملحق",
  /\{isAddendum && \(\s*\n\s*<div className="rounded-xl border border-amber-200/.test(page)
);
check(
  "وعنوانُها يقول ما هي",
  /البنود المعدَّلة بهذا الملحق \(\{amendedTerms\.length\}\)/.test(page)
);
check(
  "ولها زرُّ إضافةٍ وحذفٍ مستقلّ",
  /setAmendedTerms\(\(prev\) => \[\.\.\.prev, ""\]\)/.test(page) &&
    /setAmendedTerms\(\(prev\) => prev\.filter\(\(_, i\) => i !== index\)\)/.test(page)
);

/* ------------------------------------------------------------------ */
console.log("\nوتُطبع في ورقة الملحق:\n");

const sheet = page.slice(page.indexOf("function ContractSheet"));
check(
  "تحت عنوانها",
  /البنود المعدَّلة بهذا الملحق\s*\n\s*<\/h3>/.test(sheet)
);
check(
  "في الملحق وحدَه",
  /\{isAddendum && \(contract\.amendedTerms \?\? \[\]\)\.length > 0 && \(/.test(sheet),
  "وورقةُ العقد الأصل لا بنودَ «معدَّلة» فيها"
);
check(
  "ولا يُطبع عنوانٌ بلا سطور",
  /\(contract\.amendedTerms \?\? \[\]\)\.length > 0/.test(sheet)
);
check(
  "ومرقَّمةً كالالتزامات",
  /\(contract\.amendedTerms \?\? \[\]\)\.map\(\(text, index\) => \(/.test(sheet)
);
check(
  "وقبل جدول الدفعات",
  sheet.indexOf("البنود المعدَّلة بهذا الملحق") <
    sheet.indexOf("{/* القيمة والدفعات */}"),
  "فما تغيّر من شروطٍ يُقرأ قبل ما تغيّر من مال"
);
check(
  "ويُذكر أنّ ما سكت عنه الملحقُ باقٍ على أصله",
  /وما لم يرد تعديلُه في هذا الملحق يبقى على ما هو عليه/.test(sheet),
  "فسكوتُ الملحق ليس إلغاءً"
);

/* ------------------------------------------------------------------ */
console.log("\nوالقوائمُ تُصفَّر عند الإنشاء:\n");

const openNew = page.slice(
  page.indexOf("  const openNew = () => {"),
  page.indexOf("  const openEdit = (c: Contractor) => {")
);
check("البنود الفنية", /setClauses\(DEFAULT_CLAUSES/.test(openNew));
check(
  "والتزامات الطرف الأول",
  /setFirstDuties\(\[\]\);/.test(openNew),
  "كانت تُحمَّل ولا تُصفَّر، فيجد في عقده الجديد التزامَ عقدٍ آخر"
);
check("والتزامات الطرف الثاني", /setObligations\(\[\.\.\.DEFAULT_OBLIGATIONS\]\);/.test(openNew));
check("والبنود المعدَّلة", /setAmendedTerms\(\[\]\);/.test(openNew));
check("والدفعات", /setInstallments\(\[\]\);/.test(openNew));

console.log(
  bad === 0
    ? "\n✓ الملحقُ يُثبت ما عدّله في بندٍ يُطبع، لا في ملاحظة"
    : `\n✗ ${bad} فحصاً أخفق`
);
process.exit(bad === 0 ? 0 : 1);
