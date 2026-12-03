/**
 * يفحص التزاماتِ الطرف الأول في العقد.
 *
 *   npm run check:first-party
 *
 * شكت م. ميس فخرالدين في ٢ ديسمبر ٢٠٢٦ وهي تُدخل عقوداً جديدة: «لا
 * توجد التزاماتٌ للطرف الأول، إنّما للطرف الثاني فقط». وكانت في
 * النموذج قائمةٌ واحدةٌ تُطبع التزاماتٍ على الطرف الثاني وحدَه.
 *
 * فمن أراد أن يُثبت ما على الشركة كتبه في **الملاحظات** — وهو موضعٌ
 * لا يليق ببندٍ يُحتجّ به يوم الخلاف. ووقع ذلك فعلاً في عقد ٩٠٠٢:
 * «يلتزم الطرف الأول بتوريد المواد اللازمة لأعمال المباني» مكتوبٌ في
 * ملاحظاته لا في بنوده.
 *
 * وأربعةٌ تُحرس هنا:
 *   ١) للحقل مكانٌ في الصورة وفي الهجرة — وإلّا كُتب ولم يُحفظ.
 *   ٢) وللطرفين قائمتان متمايزتان في النموذج، لكلٍّ عنوانُها.
 *   ٣) ويُطبعان في وجهَي العقد: عقدِ المقاول وعقدِ العميل.
 *   ٤) وعقدُ العميل لا يُفتح له بندان لطرفٍ واحد — فالقالبُ فيه
 *      التزاماتٌ مطبوعة، والمكتوبُ بيدٍ يُضمّ إليها تحت عنوانٍ واحد.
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

check(
  "في صورة العقد",
  /firstPartyObligations: string\[\];/.test(store)
);
check(
  "وفي الهجرة — وما لا تعرفه الهجرةُ لا يُرفع",
  /firstPartyObligations: Array\.isArray\(c\.firstPartyObligations\)/.test(store),
  "وقعت مثلُها في المكافآت: كُتبت في الشاشة ولم تُحفظ"
);
check(
  "ويرجع فارغاً لا معطوباً",
  /firstPartyObligations: Array\.isArray\(c\.firstPartyObligations\)\s*\n\s*\? \(c\.firstPartyObligations as unknown\[\]\)\.map\(\(o\) => str\(o\)\)\.filter\(Boolean\)\s*\n\s*: \[\],/.test(
    store
  ),
  "فعقدٌ قديمٌ لا حقلَ فيه يُفتح ولا يسقط"
);

/* ------------------------------------------------------------------ */
console.log("\nوللطرفين قائمتان لا قائمة:\n");

check("للأولى حالتُها", /const \[firstDuties, setFirstDuties\] = useState<string\[\]>\(\[\]\);/.test(page));
check(
  "وتُملأ عند فتح العقد للتعديل",
  /setFirstDuties\(\[\.\.\.\(c\.firstPartyObligations \?\? \[\]\)\]\)/.test(page)
);
check(
  "وتُحفظ مع العقد",
  /firstPartyObligations: isAddendum \? \[\] : \[\.\.\.firstDuties\],/.test(page),
  "والملحقُ يرث شروطَ أصله فلا يُكرّرها"
);
check(
  "وعنوانُها يقول لمن هي",
  /التزامات الطرف الأول — الشركة \(\{firstDuties\.length\}\)/.test(page)
);
check(
  "وعنوانُ الأخرى صار يقول لمن هي أيضاً",
  /التزامات الطرف الثاني والمواصفات الفنية \(\{obligations\.length\}\)/.test(page),
  "فقائمةٌ اسمُها «الالتزامات» لا يُعرف على من هي"
);
check(
  "ولكلٍّ زرُّ إضافةٍ وحذفٍ مستقلّ",
  /setFirstDuties\(\(prev\) => \[\.\.\.prev, ""\]\)/.test(page) &&
    /setFirstDuties\(\(prev\) => prev\.filter\(\(_, i\) => i !== index\)\)/.test(page)
);

/* ------------------------------------------------------------------ */
console.log("\nوتُطبعان في وجهَي العقد:\n");

const sheet = page.slice(page.indexOf("function ContractSheet"));
check(
  "في عقد المقاول بندٌ للطرف الأول",
  /البند \{clauseNo\+\+\} — التزامات الطرف الأول/.test(sheet)
);
check(
  "وبندُ الطرف الثاني صار مسمّىً",
  /البند \{clauseNo\+\+\} — التزامات الطرف الثاني والمواصفات الفنية/.test(sheet)
);
check(
  "والأولُ قبل الثاني كترتيب العقد",
  sheet.indexOf("التزامات الطرف الأول") <
    sheet.indexOf("التزامات الطرف الثاني والمواصفات الفنية")
);
check(
  "وفي عقد العميل يُضمّ المكتوبُ إلى المطبوع",
  /\.\.\.CLIENT_FIRST_PARTY_DUTIES,\s*\n\s*\.\.\.\(contract\.firstPartyObligations \?\? \[\]\),/.test(
    sheet
  ),
  "فالقارئُ لا يعنيه من أين جاء السطر"
);
check(
  "ولا يُفتح لعقد العميل بندان لطرفٍ واحد",
  (sheet.match(/التزامات الطرف الأول \(الشركة\)/g) ?? []).length === 1,
  `${(sheet.match(/التزامات الطرف الأول \(الشركة\)/g) ?? []).length} عنوان`
);
check(
  "وعقدٌ بلا التزاماتٍ مكتوبةٍ لا يُطبع له بندٌ فارغ",
  /\(contract\.firstPartyObligations \?\? \[\]\)\.length > 0 && \(/.test(sheet)
);

console.log(
  bad === 0
    ? "\n✓ لكلِّ طرفٍ التزاماتُه، تُكتب في بابها وتُطبع في بندها"
    : `\n✗ ${bad} فحصاً أخفق`
);
process.exit(bad === 0 ? 0 : 1);
