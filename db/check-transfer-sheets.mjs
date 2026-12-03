/**
 * يفحص كشفَي التحويل البنكي.
 *
 *   node db/check-transfer-sheets.mjs [نسخة.json]
 *
 * الرواتب تنزل بكشفين لا بكشفٍ واحد: الأول الأجر المسجَّل في ملفّ الشركة
 * بوزارة الشؤون — يُرفع كما هو في الملفّ — والثاني تكملةُ الأجر الفعلي.
 * وكان صاحب الشركة يقسمهما بيده كل شهر.
 *
 * والذي يُخشى منه:
 *   • أن يُنقص المسجَّل بخصمٍ، فيظهر الموظف في الوزارة مأخوذاً من راتبه.
 *   • أن يُحوَّل لمن لا أجر مسجَّل له في كشف الشؤون — صاحبُ المكافأة ومن
 *     لم يُسجَّل بعد.
 *   • ألّا يساوي الكشفان مجموعَ الصافي، فيُدفع أكثر أو أقلّ.
 */
import fs from "fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);

let bad = 0;
const check = (label, ok, detail = "") => {
  if (!ok) bad++;
  console.log(`  ${ok ? "✓" : "✗"} ${label}${detail ? " — " + detail : ""}`);
};

const { transferSheets, bankPaid } = await jiti.import("../lib/payroll.ts");

const worker = (over) => ({
  id: over.id,
  name: over.name,
  active: true,
  registeredWage: 0,
  iban: "KW00TEST",
  ...over,
});
const line = (id, name, net) => ({ employeeId: id, employeeName: name, net });

console.log("\nالكشفان يقتسمان الصافي:\n");

const employees = [
  worker({ id: "a", name: "عاملٌ مسجَّل", registeredWage: 100 }),
  worker({ id: "b", name: "صاحب مكافأة", registeredWage: 0 }),
  worker({ id: "c", name: "مسجَّلٌ بلا بدل", registeredWage: 100 }),
];
let out = transferSheets(
  [line("a", "عاملٌ مسجَّل", 280), line("b", "صاحب مكافأة", 300), line("c", "مسجَّلٌ بلا بدل", 100)],
  employees
);

check("كشف الشؤون = مجموع المسجَّل", out.registeredTotal === 200, String(out.registeredTotal));
check("وكشف التكملة = الباقي", out.topUpTotal === 480, String(out.topUpTotal));
check(
  "ومجموعهما هو الصافي بلا زيادةٍ ولا نقص",
  out.registeredTotal + out.topUpTotal === out.netTotal && out.netTotal === 680,
  String(out.netTotal)
);
check(
  "وصاحب المكافأة كلُّه في التكملة",
  out.lines.find((r) => r.employeeId === "b").registered === 0 &&
    out.lines.find((r) => r.employeeId === "b").topUp === 300
);
check(
  "ومن أجره الفعلي كالمسجَّل لا تكملة له",
  out.lines.find((r) => r.employeeId === "c").topUp === 0
);

console.log("\nوالخصم من التكملة لا من المسجَّل:\n");

/* عاملٌ مسجَّلٌ بمئة، أجره الفعلي 280، خُصم منه 100 */
out = transferSheets([line("a", "عاملٌ مسجَّل", 180)], [employees[0]]);
check("المسجَّل كما هو", out.lines[0].registered === 100, String(out.lines[0].registered));
check("والخصم كلُّه من التكملة", out.lines[0].topUp === 80, String(out.lines[0].topUp));
check("ولا نقص في الرفع للوزارة", out.shortfalls.length === 0);

console.log("\nفإن تجاوز الخصمُ التكملةَ نُبِّه إليه:\n");

out = transferSheets([line("a", "عاملٌ مسجَّل", 60)], [employees[0]]);
check("المسجَّل نقص اضطراراً", out.lines[0].registered === 60);
check("ولا يُعدّ ذلك مبلغاً يُستردّ", out.lines[0].refund === 0, "فالخصمُ لم يُحوَّل له");
check("ولا تكملة", out.lines[0].topUp === 0);
check(
  "ويُكشف ليُراجَع قبل الرفع",
  out.shortfalls.length === 1 && out.shortfalls[0].employeeName === "عاملٌ مسجَّل"
);

/*
  ومن اتُّفق معه أن يُحوَّل له المسجَّلُ كاملاً ويعيد الفرق.

  وقرار صاحب الشركة في م. نوح (٢ نوفمبر ٢٠٢٦): «اتفقنا أن يكون راتبه
  في الشؤون ٦٠٠ دينار ويعيد بعد أن ينزل له الراتب في حسابه ١٥٠ إلى
  حساب الشركة… لكنني مسجّل في ملف نوح بأن راتبه ٤٥٠ وفي الشؤون ٦٠٠،
  فيجب أن يظهر في الرواتب على أنه ٦٠٠». وكان الحسابُ يقصر المسجَّلَ
  على الصافي فيُظهره ٤٥٠ ويُعلّمه ناقصاً — وذاك يُقرأ في الوزارة أنّ
  الموظفَ أُخذ من راتبه الرسمي.
*/
console.log("\nومن يُحوَّل له المسجَّل كاملاً يُعيد الفرق:\n");

const noah = worker({
  id: "n",
  name: "م. نوح",
  registeredWage: 600,
  payRegisteredInFull: true,
});
out = transferSheets([line("n", "م. نوح", 450)], [noah]);
check(
  "كشفُ الشؤون يرفع المسجَّلَ كاملاً",
  out.lines[0].registered === 600,
  String(out.lines[0].registered)
);
check("ولا تكملةَ له", out.lines[0].topUp === 0);
check(
  "والفرقُ يُعرض مبلغاً يُستردّ",
  out.lines[0].refund === 150 && out.refundTotal === 150,
  `${out.lines[0].refund} · المجموع ${out.refundTotal}`
);
check("ويُسمَّى من عليه", out.refunds.length === 1 && out.refunds[0].employeeId === "n");
check(
  "ولا يُعلَّم ناقصاً — فالمسجَّلُ رُفع كما في الملفّ",
  out.shortfalls.length === 0 && out.lines[0].short === false
);
check(
  "والصافي المستحقُّ هو أجرُه الفعليّ",
  out.netTotal === 450,
  String(out.netTotal)
);
check(
  "والمعادلة تستقيم: المسجَّل + التكملة − المستردّ = الصافي",
  out.registeredTotal + out.topUpTotal - out.refundTotal === out.netTotal
);

/*
  ومن يُعيد راتبَه كلَّه: مسجَّلُه يساوي فعليَّه فلا فرقَ يُحتسب له.

  وهذا سامي الأسد (٣ نوفمبر ٢٠٢٦): «هو أيضاً يعيد الراتب الـ٦٠٠ دينار
  إلى حساب الشركة». فلو بُني المستردُّ على الفرق وحدَه لم يظهر له شيء.
*/
out = transferSheets([line("s", "سامي الأسد", 600)], [
  worker({ id: "s", name: "سامي الأسد", registeredWage: 600, monthlyRefund: 600 }),
]);
check(
  "المستردُّ يُقرأ من ملفّه صريحاً",
  out.lines[0].refund === 600 && out.refundTotal === 600,
  String(out.lines[0].refund)
);
check("وكشفُ الشؤون كما هو", out.lines[0].registered === 600);
check(
  "ولا يُستردُّ أكثرُ من الذي حُوّل له",
  transferSheets([line("s", "سامي الأسد", 600)], [
    worker({ id: "s", name: "سامي الأسد", registeredWage: 600, monthlyRefund: 900 }),
  ]).lines[0].refund === 600,
  "فردُّ ما لم يُقبَض دعوى"
);
check(
  "والصريحُ مقدَّمٌ على الفرق",
  transferSheets([line("n", "م. نوح", 450)], [
    { ...noah, monthlyRefund: 150 },
  ]).lines[0].refund === 150
);

/* ومن لم يُختر له ذلك يبقى على القاعدة */
out = transferSheets([line("n", "م. نوح", 450)], [
  { ...noah, payRegisteredInFull: false },
]);
check(
  "ومن لم يُختر له ذلك يُقصر على الصافي ويُعلَّم ناقصاً",
  out.lines[0].registered === 450 &&
    out.lines[0].refund === 0 &&
    out.shortfalls.length === 1,
  "فلا يُحوَّل لأحدٍ ما لم يستحقّه إلا باختيارٍ مكتوب"
);

/*
  وقيدُ الاسترداد بضغطةٍ واحدة.

  وطلبُه: «عندما يُصرف الراتب وعندما يعيد نوحٌ الذي عليه يكون هناك زرٌّ
  جاهزٌ يُنشئ الحركة بضغطةٍ منّي ثمّ تُعتمد — حتى لا أنسى الحركةَ
  وتسجيلَها».
*/
console.log("\nوقيدُ الاسترداد يُكتب بضغطةٍ ولا يُكتب مرّتين:\n");

const { refundDescription } = await jiti.import("../lib/payroll.ts");
const screen = fs
  .readFileSync("app/page.tsx", "utf8")
  .replace(/\r\n/g, "\n");

check(
  "للمستردّ لوحةٌ تسمّي من عليه",
  /ما يُعيدونه إلى حساب الشركة/.test(screen)
);
check("وزرٌّ يكتب القيد", /اكتب قيد الاسترداد/.test(screen));
check(
  "والقيدُ من موضع القبض إلى حساب أجره",
  /debitCode: refundAccount,\s*\n\s*creditCode: account,/.test(screen),
  "فالمرتجعُ يُنقص المصروف ولا يُعدّ إيراداً"
);
check(
  "وينتظر الاعتماد ولا يَنفذ وحدَه",
  /approval: "بانتظار الاعتماد",/.test(screen) &&
    /stampApproval\(movement\)/.test(screen)
);
check(
  "ولا يُكتب مرّتين — يُعرف المكتوبُ ببيانه",
  /if \(refundEntry\(row\)\) return;/.test(screen)
);
check(
  "ونصُّ البيان من دالّةٍ واحدةٍ يُكتب بها ويُعرف بها",
  (screen.match(/refundDescription\(row\.employeeName, monthLabel\(month\)\)/g) ?? [])
    .length === 2,
  "فلو اختلف الموضعان ظهر الزرُّ أبداً وكُتب القيدُ مرّتين"
);
check(
  "والبيانُ يحمل الاسمَ والشهر",
  refundDescription("م. نوح", "أكتوبر 2026") ===
    "استرداد من راتب أكتوبر 2026 — م. نوح",
  refundDescription("م. نوح", "أكتوبر 2026")
);
check(
  "ويُقبض نقداً أو بالبنك باختياره",
  /const refundAccount = refundVia === "الصندوق" \? "1111" : "1112";/.test(
    screen
  ) && /debitCode: refundAccount,/.test(screen)
);
check(
  "ولا يُودع إلا ما قُبض نقداً",
  /m\.debitCode === "1111"/.test(screen) &&
    /cashRefunds\.reduce\(\(sum, m\) => sum \+ m\.amount, 0\)/.test(screen),
  "فمجموعُ المقبوض لا مجموعُ المتوقَّع"
);
check(
  "وقيدُ الإيداع واحدٌ من الصندوق إلى البنك",
  /debitCode: "1112",\s*\n\s*creditCode: "1111",/.test(screen) &&
    /اكتب قيد الإيداع في البنك/.test(screen)
);
check(
  "ولا يُكتب الإيداعُ مرّتين",
  /if \(depositEntry \|\| depositTotal <= 0\) return;/.test(screen)
);
check(
  "ومن قُيّد استردادُه يُقال له قُيّد ورقمُه",
  /قُيّد — قيدُ رقم \{written\.entryNo\}/.test(screen)
);

console.log("\nوالصافي الصفر لا يُحوَّل له شيء:\n");
out = transferSheets([line("a", "عاملٌ مسجَّل", 0)], [employees[0]]);
check("لا في هذا ولا في ذاك", out.registeredTotal === 0 && out.topUpTotal === 0);

/* ---- وعلى ملفّات الشركة ---- */
const BACKUP = process.argv[2];
if (BACKUP && fs.existsSync(BACKUP)) {
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.localStorage = globalThis.window.localStorage;
  const { parseBackup } = await jiti.import("../lib/storage.ts");
  const state = parseBackup(fs.readFileSync(BACKUP, "utf8"));
  const staff = state.employees.filter((e) => e.active);

  /* صافٍ افتراضي: الأجر الفعلي وبدلاته، بلا خصم — لقياس القسمة وحدها */
  const rows = staff.map((e) => ({
    employeeId: e.id,
    employeeName: e.name,
    net:
      (Number(e.basicWage) || 0) +
      (e.allowances ?? []).reduce((s, a) => s + (Number(a.amount) || 0), 0),
  }));
  const real = transferSheets(rows, staff);

  console.log("\nوعلى ملفّات الشركة (بلا خصومات):\n");
  console.log(`     كشف الشؤون: ${real.registeredTotal.toFixed(3)} د.ك`);
  console.log(`     كشف التكملة: ${real.topUpTotal.toFixed(3)} د.ك`);
  console.log(`     المجموع: ${real.netTotal.toFixed(3)} د.ك · ${real.lines.length} موظفاً`);
  const noIban = real.lines.filter((r) => !r.iban);
  check(
    "ولكلٍّ آيبانٌ يُحوَّل إليه",
    noIban.length === 0,
    noIban.length ? noIban.map((r) => r.employeeName).join("، ") : "الجميع"
  );
}

console.log("\nوالكشفان يُطبعان ليُنقلا إلى البنك:\n");

const page = fs.readFileSync("app/page.tsx", "utf8");
check("للكشفين ورقةٌ مستقلّة", page.includes("function TransferSheet({"));
check("وزرٌّ يفتحها", page.includes("🖨 اطبع الكشفين"));
check(
  "وكلُّ كشفٍ في صفحةٍ وحده — فهما يُرفعان منفصلين",
  page.includes('breakBefore: "page"')
);
check(
  "وفيها ترويسة الشركة وشهر المسيّر",
  page.includes("{company.name}") && page.includes("{monthName}")
);
check("والآيبان لكل سطر", page.includes("{row.iban || \"—\"}"));
check(
  "والمجموع بالحروف كما في السندات",
  page.includes("amountInWords(part.total)")
);
check("وموضع توقيعٍ واعتماد", page.includes("اعتمده"));
check(
  "واللوحة نفسها لم تعد تُخفى عند الطباعة",
  !page.includes('<div className="mt-6 rounded-xl border border-slate-200 p-4 no-print">')
);

/* ------------------------------------------------------------------ */
/*
  ما يخرج من البنك هو ما يُقيَّد.

  وقعت في مسيّر نوفمبر ٢٠٢٦: م. نوح أجرُه ٤٥٠ ومسجَّلُه ٦٠٠ واختير له
  «يُحوَّل المسجَّلُ كاملاً». فرُحّل في الدفاتر ٤٥٠ وخرج من البنك ٦٠٠،
  ومئةٌ وخمسون لا يعرفها دفتر. ولوحةُ الاسترداد تعرض زرَّه، ولو ضُغط
  لأنقص مصروفَه إلى ٣٠٠ — يُنقص ما لم يُقيَّد.
*/
console.log();
console.log("والمقيَّدُ ما خرج من البنك:");
console.log();

const who = (over = {}) => ({
  id: "e1",
  name: "فلان",
  iban: "",
  basicWage: 450,
  registeredWage: 600,
  payRegisteredInFull: false,
  monthlyRefund: 0,
  ...over,
});

check(
  "من لا مسجَّلَ له يخرج له صافيه",
  bankPaid(who({ registeredWage: 0 }), 300) === 300
);
check(
  "ومن مسجَّلُه أقلُّ من صافيه يخرج له صافيه — المسجَّلُ وتكملتُه",
  bankPaid(who({ registeredWage: 200 }), 350) === 350
);
check(
  "ومن مسجَّلُه يساوي صافيه يخرج له صافيه",
  bankPaid(who({ registeredWage: 600 }), 600) === 600
);
check(
  "ومن مسجَّلُه أكبرُ ولم يُختر له الرفعُ الكامل يخرج له صافيه",
  bankPaid(who({ payRegisteredInFull: false }), 450) === 450,
  "فالمسجَّلُ لا يتجاوز الصافيَ إلّا باتفاق"
);
check(
  "ومن اختير له الرفعُ الكامل يخرج له المسجَّل",
  bankPaid(who({ payRegisteredInFull: true }), 450) === 600,
  "٤٥٠ أجرُه و٦٠٠ مسجَّلُه — والبنكُ يدفع ٦٠٠"
);
check(
  "ولا يُرفع كاملاً من لا مسجَّلَ له",
  bankPaid(who({ payRegisteredInFull: true, registeredWage: 0 }), 450) === 450
);

const upheld = who({ payRegisteredInFull: true });
const sheetRow = transferSheets(
  [{ employeeId: "e1", employeeName: "فلان", net: 450 }],
  [upheld]
).lines[0];
check(
  "وكشفُ التحويل يوافق المقيَّد",
  sheetRow.registered + sheetRow.topUp === bankPaid(upheld, 450),
  sheetRow.registered + " + " + sheetRow.topUp
);
check(
  "والمستردُّ فرقُ ما خرج عن الأجر الفعليّ",
  sheetRow.refund === 150,
  String(sheetRow.refund)
);
check(
  "فيصير المصروفُ بعد الاسترداد أجرَه الفعليّ",
  bankPaid(upheld, 450) - sheetRow.refund === 450
);

check(
  "والترحيلُ يُقيّد ما خرج لا الصافي",
  page.includes("const paid = bankPaid(employee, line.net);") &&
    page.includes("amount: paid,"),
  "وإلّا بقي الفرقُ خارج الدفاتر"
);
check(
  "ولا يُقيَّد صفر",
  page.includes("if (paid > 0)") && !page.includes("amount: line.net,")
);
check(
  "ويُقال في البيان أنّ المحوَّلَ هو المسجَّل",
  page.includes("حُوّل المسجَّل في الشؤون، ويُستردّ منه"),
  "فمن قرأ ٦٠٠ لمن أجرُه ٤٥٠ سأل عنها"
);
console.log(
  bad === 0
    ? "\n✓ كشفان يقتسمان الصافي، والمقيَّدُ ما خرج من البنك"
    : `\n✗ ${bad} فحصاً أخفق`
);
process.exit(bad === 0 ? 0 : 1);
