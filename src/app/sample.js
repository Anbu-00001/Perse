// The sample a judge or a new site can create in one click: five short pages
// of the kinds a medical-information or patient-support team writes, under one
// parent page. The company, its programmes and its data are made up; the
// medicines and their labels are real. drill/acme-key.json says, for every
// number on these pages, what the FDA label says about it; it was written from
// the labels, not from Perse.

export const SAMPLE_TITLE = 'Perse sample: Acme medical information (fictional)';

const NOTE = '<p><em>Fictional sample for Perse; not medical advice. Acme Patient Services and its programmes are made up. Always use the current FDA label.</em></p>';

/** The five pages, in the order they are created. `slug` is the page's id in the answer key. */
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
];

// Which real, public mistake each planted error copies. Sources are described,
// not named: a publisher may correct its page (which would make a name here
// out of date), the sealed chart list opens only on 2026-12-12, and the sample
// must not read as aimed at anyone. The README links the evidence.
const SOURCES = '<p><strong>Where the wrong numbers come from.</strong> The pages and the company are made up, but three of their wrong numbers copy real mistakes found in public. The room-temperature limit on SR-014 matches a US health plan\'s refrigerator chart that was still online in November 2026. The temperature for the opened insulin pen on the training page matches a diabetes educator\'s public insulin chart; its author checked the label and agreed to correct it. The Prolia limit on the call guide is what two AI models answered from memory in our test. The evidence for each is in the Perse README.</p>';

/** The parent page: what the sample is, and no numbers of its own. */
export function sampleParentBody() {
  return `${NOTE}<p>Five pages of the kinds a medical-information or patient-support team writes: a standard response, a call guide, training material, a software spec and an excursion answer. Perse checks every storage number on them against the FDA label on DailyMed. Open a page and look at the Perse byline, or open Perse in the Apps menu for the whole space.</p>${SOURCES}`;
}
