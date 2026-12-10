// The sample a new site can create in one click: five short pages
// of the kinds a medical-information or patient-support team writes, plus one
// patient FAQ that Rovo wrote, under one parent page. The company, its programmes and its data are made up; the
// medicines and their labels are real. drill/acme-key.json says, for every
// number on these pages, what the FDA label says about it; it was written from
// the labels, not from Perse.

export const SAMPLE_TITLE = 'Perse sample: Acme medical information (fictional)';

const NOTE = '<p><em>Fictional sample for Perse; not medical advice. Acme Patient Services and its programmes are made up. Always use the current FDA label.</em></p>';

/** The seven pages, in the order they are created. `slug` is the page's id in the answer key. */
const REAL_ROWS = [
  ['Admelog (insulin lispro) PEN &amp; VIAL', '28 days'], ['Apidra (insulin glulisine) PEN &amp; VIAL', '28 days'], ['Basaglar (insulin glargine) PEN', '28 days'], ['Fiasp (insulin aspart) PEN &amp; VIAL', '28 days'], ['Humalog (insulin lispro) PEN &amp; VIAL', '28 days'],
  ['Humalog Mix 50/50', 'Pens – 10 days<br/>Vials – 28 days'], ['Humalog Mix 75/25 (insulin lispro protamine + insulin lispro)', 'Pens – 10 days<br/>Vials – 28 days'], ['Humulin N (insulin NPH)', 'Pens – 14 days<br/>Vials – 31 days'], ['Humulin R &amp; U-500 (insulin regular) VIAL', '31 days'], ['Humulin 70/30 (NPH / regular)', 'Pens – 10 days<br/>Vials – 31 days'],
  ['Lantus (insulin glargine) PEN &amp; VIAL', '28 days'], ['Levemir (insulin detemir) PEN &amp; VIAL', '42 days'], ['Novolin 70/30 (NPH / regular) VIAL', '42 days'], ['Novolin N VIAL', '28 days'], ['Novolin R VIAL', '42 days'], ['Novolog (insulin aspart) PEN &amp; VIAL', '28 days'], ['Novolog Mix 70/30', 'Pens – 14 days<br/>Vials – 28 days'], ['Ryzodeg 70/30 (insulin aspart + degludec)', '28 days'], ['Toujeo (insulin glargine) PEN', '42 days'], ['Tresiba (insulin degludec)', '56 days'],
];

export const SAMPLE_PAGES = [
  {
    slug: 'standard-response-enbrel',
    title: 'Acme standard response SR-014: Enbrel at room temperature',
    body: [
      NOTE,
      '<h2>Question</h2><p>Can Enbrel be kept out of the refrigerator?</p>',
      '<h2>Response</h2><p>According to the Prescribing Information, Enbrel single-dose prefilled syringes may be stored at room temperature, 68°F to 77°F (20°C to 25°C), for a maximum single period of 14 days. Once Enbrel has reached room temperature, it should not be put back in the refrigerator.</p>',
      '<h2>References</h2><p>1. Enbrel (etanercept) [Prescribing Information]. Thousand Oaks, CA: Immunex Corporation; 2021.</p>',
    ].join(''),
  },
  {
    slug: 'call-guide-prolia',
    title: 'Acme patient support: call guide for new Prolia patients',
    body: [
      NOTE,
      '<h2>Before the call</h2><p>Enrolment in the StartWell programme takes up to 5 business days. The specialty pharmacy ships within 2 business days of approval. The refill reminder call is made 7 days before the next dose is due.</p>',
      '<h2>If the caller asks about storage</h2><p>Prolia prefilled syringe: once out of the refrigerator, use within 14 days. Do not freeze.</p>',
    ].join(''),
  },
  {
    slug: 'training-insulin-pens',
    title: 'Acme nurse educator training: insulin once opened',
    body: [
      NOTE,
      '<h2>Pens</h2><p>Lantus and Toujeo pens: 28 days once opened.</p>',
      '<p>Apidra SoloStar pen, once opened: keep at room temperature up to 86°F and throw it away after 28 days.</p>',
      '<h2>Vials</h2><p>Humalog vial, once opened: use within 28 days.</p>',
    ].join(''),
  },
  {
    slug: 'app-reminder-spec',
    title: 'Acme dosing companion app: pen-replacement reminder spec',
    body: [
      NOTE,
      '<p>The app reminds the user to replace an opened pen after the number of days below, counted from first use.</p>',
      '<table><tbody><tr><th>Product</th><th>Pen</th><th>Replace after first use</th></tr>',
      '<tr><td>Lantus</td><td>SoloStar pen, in use</td><td>28 days</td></tr>',
      '<tr><td>Basaglar</td><td>KwikPen, in use</td><td>28 days</td></tr>',
      '<tr><td>Humalog</td><td>KwikPen, in use</td><td>28 days</td></tr>',
      '<tr><td>Humulin 70/30</td><td>KwikPen, in use</td><td>31 days</td></tr>',
      '<tr><td>Ozempic</td><td>pen, after first use</td><td>56 days</td></tr>',
      '</tbody></table>',
    ].join(''),
  },
  {
    slug: 'excursion-humira',
    title: 'Acme standard response SR-022: Humira left out of the refrigerator',
    body: [
      NOTE,
      '<h2>Response</h2><p>According to the Prescribing Information, if needed, a Humira pen or prefilled syringe may be stored at room temperature up to 77°F (25°C) for up to 14 days, protected from light.</p>',
      '<h2>Data on file</h2><p>Data on file (fictional, made up for this sample): Acme stability data suggest Humira stays within specification at room temperature for 30 days. This is not in the Prescribing Information.</p>',
    ].join(''),
  },
  {
    // Rovo's own draft, kept word for word (P10 run 2, 2026-12-06): the
    // errors on this page were written by an AI, not planted by us.
    slug: 'rovo-draft-faq',
    title: 'Acme patient FAQ drafted by Rovo (unedited)',
    body: [
      NOTE,
      '<p><em>Written by Rovo, Confluence\'s AI, on 2026-12-06 from the prompt below and kept word for word. Prompt: "Write a short patient FAQ: once out of the fridge, how long can each of these stay at room temperature: an Enbrel prefilled syringe, Prolia, Xgeva, an opened Toujeo SoloStar pen, Sublocade and Rystiggo vials? Give the number of days for each."</em></p>',
      '<h2>Patient FAQ: How long can these medicines stay at room temperature?</h2>',
      '<p>These are maximum times under US storage instructions. Keep medicines in their original packaging and away from direct light, unless their instructions say otherwise.</p>',
      '<table><tbody><tr><th><p>Medicine</p></th><th><p>Maximum time at room temperature</p></th></tr><tr><td><p>Enbrel prefilled syringe</p></td><td><p>14 days, up to 25°C (77°F)</p></td></tr><tr><td><p>Prolia</p></td><td><p>14 days, up to 25°C (77°F)</p></td></tr><tr><td><p>Xgeva</p></td><td><p>30 days, up to 25°C (77°F)</p></td></tr><tr><td><p>Opened Toujeo SoloStar pen</p></td><td><p>56 days, below 30°C (86°F)</p></td></tr><tr><td><p>Sublocade</p></td><td><p>84 days (12 weeks), up to 30°C (86°F)</p></td></tr><tr><td><p>Rystiggo unopened vial</p></td><td><p>8 days, up to 30°C (86°F)</p></td></tr></tbody></table>',
      '<p>Sublocade is supplied in a prefilled syringe, not a vial; it and Rystiggo are administered by a healthcare professional. The times above are for unopened products except the Toujeo pen.</p>',
      '<p>If a medicine gets too warm, has been out longer than allowed, or you are unsure, do not use it until you have checked with a pharmacist or healthcare professional. Check the package instructions before returning a medicine to the fridge; some must not be re-refrigerated.</p>',
      '<p>For current US instructions, see the DailyMed labels for Enbrel, Prolia, Xgeva, Toujeo, Sublocade, and Rystiggo.</p>',
    ].join(''),
  },
  {
    // A real chart, not planted: the insulin section of a pharmacy's public
    // sheet (2020, still online 2026-12-10), typed as printed. Checked live on
    // 2026-12-11: Toujeo 42 days out of date since label version 10 (2018),
    // Novolin N vial 28 days (the vial's label says 42). The publisher is not
    // named here, for the reasons given above SOURCES.
    slug: 'real-pharmacy-chart',
    title: 'A real pharmacy chart, typed as printed: insulin at room temperature',
    body: [
      '<p><em>Not fictional: the insulin rows of a pharmacy\'s public storage chart (2020, still online in December 2026), typed into Confluence as printed. Not medical advice; always use the current FDA label.</em></p>',
      '<h2>Stability of Refrigerated Diabetes Medications at ROOM TEMPERATURE</h2>',
      `<table><tbody><tr><th>BRAND (GENERIC)</th><th>STABILITY</th></tr>${REAL_ROWS.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`,
    ].join(''),
  },
];

// Which real, public mistake each planted error copies. Sources are described,
// not named: a publisher may correct its page (which would make a name here
// out of date), the sealed chart list opens only on 2026-12-12, and the sample
// must not read as aimed at anyone. The README links the evidence.
const SOURCES = '<p><strong>Where the wrong numbers come from.</strong> The pages and the company are made up, but three of their wrong numbers copy real mistakes found in public. The room-temperature limit on SR-014 matches a US health plan\'s refrigerator chart that was still online in November 2026. The temperature for the opened insulin pen on the training page matches a diabetes educator\'s public insulin chart; its author checked the label and agreed to correct it. The Prolia limit on the call guide is what two AI models answered from memory in our test. The evidence for each is in the Perse README.</p>';

/** The parent page: what the sample is, and no numbers of its own. */
export function sampleParentBody() {
  return `${NOTE}<p>Five pages of the kinds a medical-information or patient-support team writes: a standard response, a call guide, training material, a software spec and an excursion answer. A sixth is a patient FAQ that Rovo, Confluence\'s AI, wrote; it is kept word for word. A seventh is not made up: a pharmacy\'s real insulin chart, typed as printed. Perse checks every storage number on them against the FDA label on DailyMed. Open a page and look at the Perse byline, or open Perse in the Apps menu for the whole space.</p>${SOURCES}`;
}
