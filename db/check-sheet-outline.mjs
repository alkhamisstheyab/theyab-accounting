/**
 * يفحص مخطَّطَ الورقة — البنودَ كما تُطبع.
 *
 *   npm run check:sheet-outline
 *
 * كانت بنودُ القالب تُطبع ولا تُرى: التمهيدُ الثابتُ والختاميةُ
 * الأربعةُ في عقد المقاول، و«أولاً» والمدّةُ والتزاماتُ الشركة
 * والختاميةُ الستّةُ في عقد العميل. فمن كان في عقده شرطٌ لا يناسبه —
 * ككفالةِ خمس سنواتٍ في عقد توريدٍ لا بناء — لم يجد في النموذج له
 * موضعاً، فيطبع الورقةَ ويشطب بالقلم.
 *
 * وطلبه ذياب الخميس في ٧ ديسمبر ٢٠٢٦: «أبي كل البنود اللي بتنطبع
 * تلقائي تكون ظاهرة عندي بنفس الترتيب اللي رح يطلع بالطباعة مع
 * القدرة على التعديل عليها».
 *
 * وخمسةٌ تُحرس:
 *
 *   ١) **للتعديل مكانٌ يُحفظ فيه.** حقلٌ في الصورة وفي الهجرة — وما
 *      لا تعرفه الهجرةُ لا يُرفع إلى الخادم ولا يصل إلى الورقة.
 *
 *   ٢) **والترتيبُ واحدٌ في الموضعين.** مفاتيحُ المخطَّط بترتيبها هي
 *      ترتيبُ مواضعها في ورقة الطباعة — فلو قُدّم بندٌ في الورقة ولم
 *      يُقدَّم في المخطَّط لرأى في النموذج ترتيباً تخالفه الورقة،
 *      وهو عينُ ما يُشتكى منه.
 *
 *   ٣) **والمخفيُّ لا يُطبع ولا يأخذ رقماً.** فلو أُخفي بندٌ وبقي
 *      رقمُه لطُبعت ورقةٌ فيها «البند ٣» وليس فيها بندٌ ثانٍ — وهو
 *      الخطأُ الذي وُجد في ورقة ملحق أرابكو.
 *
 *   ٤) **والمحرَّرُ يُعلَم أنّه محرَّر.** نصٌّ حُرِّر لا يُعاد بناؤه من
 *      أرقام العقد، فمن غيّر المدّةَ بعد تحريره طبع نصّاً يقول
 *      المدّةَ القديمة — فله رايةٌ في النموذج تقول ذلك.
 *
 *   ٥) **ولا يُزرع صفٌّ لم يُمسّ.** الصفُّ يُنشأ عند التحرير وحدَه،
 *      ويُطرح عند الحفظ إن لم يحمل نصّاً ولا إخفاء.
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
const { sheetOutline, clauseShown, clauseText } = await jiti.import(
  "../lib/contract-template.ts"
);

const numbers = {
  durationDays: 90,
  delayPenaltyPerDay: 25,
  maxPenaltyPercent: 5,
  terminationAfterDays: 6,
  warrantyYears: 5,
};
const counts = {
  clauses: 4,
  firstDuties: 2,
  obligations: 4,
  amendedTerms: 3,
  works: 6,
  installments: 6,
};
const outline = (opts) =>
  sheetOutline({
    isClient: false,
    isAddendum: false,
    edits: [],
    numbers,
    counts,
    hasPreamble: true,
    hasNotes: true,
    ...opts,
  });

/* ------------------------------------------------------------------ */
console.log("\nللتعديل مكانٌ يُحفظ فيه:\n");

check("في صورة العقد", /\n  sheetClauses: SheetClauseEdit\[\];/.test(store));
check(
  "وللتعديل نفسِه صورةٌ معلنة",
  /export type SheetClauseEdit = \{\n  key: string;\n  title: string;\n  body: string;\n  hidden: boolean;\n\};/.test(
    store
  )
);
check(
  "وفي الهجرة — وما لا تعرفه الهجرةُ لا يُرفع",
  /sheetClauses: Array\.isArray\(c\.sheetClauses\)/.test(store),
  "وقعت مثلُها في المكافآت: كُتبت في الشاشة ولم تُحفظ"
);
check(
  "وبندٌ بلا مفتاحٍ يُطرح",
  /\.filter\(\(e\) => e\.key\)/.test(store),
  "فلا يُعرف على أيِّ بندٍ يعلو"
);
check("ولا افتراضَ له", !/sheetClauses:[^\n]*DEFAULT/.test(store));

/* ------------------------------------------------------------------ */
console.log("\nوالترتيبُ واحدٌ في النموذج والورقة:\n");

/* مواضعُ المفاتيح في ورقة الطباعة — بترتيب ظهورها في المصدر */
const sheet = page.slice(page.indexOf("function ContractSheet"));
/*
  والبنودُ الختاميةُ تُطبع في حلقةٍ واحدة، فموضعُها موضعُ حلقتها —
  وترتيبُها داخلها ترتيبُ القالب نفسِه، فلا مَوضعَ للخلاف فيه.
*/
/* والمصدرُ بلا فراغاتٍ — فالصياغةُ تُقسَّم على أسطرٍ ولا يتغيّر معناها */
const flat = [...sheet].filter((ch) => ch > " ").join("");
const CLOSING_LOOP = sheet.indexOf("closingShown.map((clause) => (");
const keyAt = (key) =>
  key.startsWith("closing.") ? CLOSING_LOOP : sheet.indexOf(`"${key}"`);

for (const [isClient, label] of [
  [false, "عقد المقاول"],
  [true, "عقد العميل"],
]) {
  const rows = outline({ isClient });
  const textKeys = rows.filter((r) => r.kind === "text").map((r) => r.key);
  check(
    `${label}: بنودُ قالبه كلُّها لها موضعٌ في الورقة (${textKeys.length})`,
    textKeys.every((k) => keyAt(k) !== -1),
    textKeys.filter((k) => keyAt(k) === -1).join(" · ") || ""
  );
  /*
    ولا يكفي أن يكون للبند موضعٌ: لا بدّ أن يُقرأ نصُّه من التعديل.

    كانت الختاميةُ تُنخل من المخفيّ ثمّ تُطبع من القالب — فالإخفاءُ
    يعمل والتحريرُ لا. حُرِّر بندُ «مدة العقد» في عقد مسّاح فحُفظ في
    العقد ولم يظهر في الورقة.
  */
  check(
    `${label}: ونصُّ كلِّ بندٍ منها يُقرأ من التعديل لا من القالب`,
    textKeys.every((k) =>
      k.startsWith("closing.")
        ? flat.includes("txt(c.key,c.title,c.body)")
        : flat.includes(`txt("${k}"`)
    ),
    "فالإخفاءُ يعمل والتحريرُ لا — وهو أكثرُ ما يُستعمل"
  );

  const places = textKeys.map(keyAt);
  check(
    `${label}: وترتيبُها في الورقة ترتيبُها في المخطَّط`,
    places.every((v, i) => i === 0 || v >= places[i - 1]),
    "فمن رأى ترتيباً في النموذج تخالفه الورقةُ لم ينفعه المخطَّط"
  );
  /* والختاميةُ آخرَ البنود، كما في العقود المبرمة */
  check(
    `${label}: والختاميةُ بعد بنوده كلِّها`,
    rows
      .filter((r) => r.kind === "text")
      .every((r, i, all) =>
        r.key.startsWith("closing.")
          ? all.slice(i).every((x) => x.key.startsWith("closing."))
          : true
      )
  );
}

check(
  "والملحقُ لا بنودَ قالبٍ فيه",
  outline({ isAddendum: true }).every((r) => r.kind === "data"),
  "بنودُه مغلقةٌ عليه، وله «البنود المعدَّلة» وحدَها"
);
check(
  "والصفُّ البيانيُّ يقول أين يُحرَّر",
  outline({}).every((r) => r.kind !== "data" || r.where),
  "فلا يُترك يبحث عن قسمٍ لم يُسمَّ له"
);

/* ------------------------------------------------------------------ */
console.log("\nوالمخفيُّ لا يُطبع ولا يأخذ رقماً:\n");

const hid = (key, isClient = false) =>
  outline({
    isClient,
    edits: [{ key, title: "", body: "", hidden: true }],
  });

check(
  "المخفيُّ بلا رقم",
  hid("closing.warranty").find((r) => r.key === "closing.warranty")?.label === "",
);
{
  const no = (label) => Number(String(label).replace(/[^0-9]+/g, ""));
  const before = outline({}).find((r) => r.key === "closing.law")?.label;
  const after = hid("closing.warranty").find((r) => r.key === "closing.law")?.label;
  check(
    "وترقيمُ ما بعده يتقدّم",
    no(after) === no(before) - 1,
    `${before} ← ${after}`
  );
}
check(
  "وعقدُ العميل يرقّم بالعربية",
  outline({ isClient: true }).find((r) => r.key === "client.first")?.label ===
    "أولاً"
);
check(
  "والورقةُ تنخل المخفيَّ من الختامية",
  flat.includes("closingShown=closing.filter((c)=>shown(c.key))"),
  "وإلّا طُبع بندٌ أُخفي"
);
check(
  "وتسأل عن كلِّ بندِ قالبٍ قبل طبعه",
  (sheet.match(/shown\("/g) ?? []).length >= 4,
  "التمهيدُ و«أولاً» والمدّةُ والتزاماتُ الشركة"
);
check(
  "وفراغُ النصّ ليس إخفاءً",
  clauseText([{ key: "k", title: "", body: "", hidden: false }], "k", "ع", "ن")
    .body === "ن" && clauseShown([{ key: "k", hidden: false }], "k"),
  "فمن مسح النصَّ أراد إخفاءه، ولو حُسب نصّاً لطُبع عنوانٌ بلا بند"
);

/* ------------------------------------------------------------------ */
console.log("\nوالمحرَّرُ يُعلَم أنّه محرَّر:\n");

check(
  "النصُّ المحرَّر يعلو على القالب",
  outline({ edits: [{ key: "closing.warranty", title: "", body: "لا كفالة", hidden: false }] })
    .find((r) => r.key === "closing.warranty")?.body === "لا كفالة"
);
check(
  "وله رايةٌ",
  outline({ edits: [{ key: "closing.warranty", title: "", body: "لا كفالة", hidden: false }] })
    .find((r) => r.key === "closing.warranty")?.edited === true
);
check(
  "ورايتُه تُطبع في النموذج",
  /محرَّر — لا يتبع أرقام العقد/.test(page),
  "فمن غيّر المدّة بعد تحريره طبع نصّاً يقول المدّةَ القديمة"
);
check(
  "وله زرُّ إرجاعٍ إلى القالب",
  /const resetClause = \(key: string\) =>/.test(page) &&
    /onReset\(row\.key\)/.test(page)
);
check(
  "وما لم يُحرَّر يتبع أرقامَ العقد",
  outline({ numbers: { ...numbers, warrantyYears: 7 } })
    .find((r) => r.key === "closing.warranty")
    ?.body.includes("7"),
  "فالكفالةُ سبعٌ متى كُتب في العقد سبع"
);

/* ------------------------------------------------------------------ */
console.log("\nولا يُزرع صفٌّ لم يُمسّ:\n");

const openNew = page.slice(
  page.indexOf("  const openNew = () => {"),
  page.indexOf("  const openEdit = (c: Contractor) => {")
);
check("يُصفَّر عند إنشاء عقدٍ جديد", /setSheetClauses\(\[\]\);/.test(openNew));
check(
  "ويُحمَّل عند التعديل",
  /setSheetClauses\(\(c\.sheetClauses \?\? \[\]\)\.map\(\(e\) => \(\{ \.\.\.e \}\)\)\);/.test(
    page
  )
);
check(
  "ولا يُحفظ صفٌّ لا نصَّ فيه ولا إخفاء",
  /sheetClauses: sheetClauses\.filter\(\(e\) => e\.hidden \|\| e\.title \|\| e\.body\),/.test(
    page
  ),
  "ذاك بندٌ مُسَّ ثمّ أُرجع، فحفظُه يجمّد نصَّ القالب على حاله"
);
check(
  "والصفُّ يُنشأ عند المسّ وحدَه",
  /const editClause = \(key: string, patch: Partial<SheetClauseEdit>\) =>/.test(page)
);
check(
  "والترتيبُ العربيُّ من مصدرٍ واحد",
  /const ORDINAL: string\[\] = CLIENT_ORDINALS;/.test(page) &&
    !/const ORDINAL = \[/.test(page),
  "فنسختان تختلفان في «الثاني عشر»"
);

console.log(
  bad === 0
    ? "\n✓ ما يُطبع يُرى ويُحرَّر، وبترتيب الورقة"
    : `\n✗ ${bad} فحصاً أخفق`
);
process.exit(bad === 0 ? 0 : 1);
