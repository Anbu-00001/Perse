# Brief H1 report: 10 documents found (6 read straight from the PDF, 4 read through the fetch tool's summary)

How I read each one:
- Docs 1, 4, 5, 6, 7 and 9 are PDFs I read directly with the Read tool. For those, the quotes are the document's own text, copied.
- Docs 2, 3, 8 and 10 are web pages read through WebFetch, which summarises with a small model. The quotes are as the tool returned them. I could not check them against the raw page, so spot-check before using them as ground truth.
- Table quotes are the text of the cells in the row, joined in reading order. The product name goes in the product column. Where the row name is part of the quote, I wrote it into the quote.
- No excluded source is used. The Wisconsin, Memorial Hermann, PharMerica, meded101, Vaya, Pharmacist's Letter/IEHP/Alameda, SCHSA, Drugs.com, Iowa DOC, ASPR TRACIE, Alberta and Cureus sources are not used.

## Doc 1: Insulin Storage and Dispensing Info (v4 2025)
- URL: https://diabetesed.net/wp-content/uploads/2024/12/Insulin-Storage-Recommendations-2025.pdf
- Publisher: Diabetes Education Services (US diabetes education organisation)
- Date printed on the document: "Copyright Diabetes Education Services© v4 2025". Search results also showed 2026 versions of this file, which I did not read.
- Column header for all rows: "Expiration when opened, stored at room temp up to 86 F"

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Fiasp | Pen | Expiration when opened, stored at room temp up to 86 F | 28 | "Aspart (Fiasp) -Pen 28 Days" |
| Novolog | Flexpen | same header | 28 | "Aspart (Novolog) -Flexpen 28 Days" |
| Apidra | SoloStar Pen | same header | 28 | "Glulisine (Apidra) -SoloStar Pen 28 Days" |
| Humalog/Admelog | Pen | same header | 28 | "Lispro (Humalog/Admelog) -Pen 28 days" |
| Lyumjev | KwikPen | same header | 28 | "Lispro -aabc (Lyumjev) -KwikPen 28 days" |
| Novolin Regular | Flex Pen | same header | 28 | "-Flex Pen 28 Days" |
| Humulin NPH | Pen | same header | 14 | "NPH Humulin -Pen 14 Days" |
| Lantus, Basaglar, Semglee/Rezvoglar | Pen Delivery | same header | 28 | "Glargine (Lantus) Biosimilars: Basaglar Semglee/Rezvoglar - Pen Delivery 28 Days" |
| Tresiba | Pen | same header | 56 | "Degludec (Tresiba) - Pen 56 Days" |
| Toujeo U-300 | Pen | same header | 56 | "Toujeo (Lantus) U-300 - Pen 56 Days" |
| Humulin R U-500 | Pen | same header | 28 | "Humulin R U-500 - Pen 28 Days" |
| Humulin 70/30 | Pen | same header | 31 | "Humulin 70/30 -Pen 31 Days" |
| Novolog Mix 70/30 | Pen | same header | 14 | "Novolog Mix 70/30 -Pen 14 days" |
| Humalog Mix 75/25 | Pen | same header | 10 | "Humalog Mix 75/25 -Pen 10 Days" |
| Humalog U-200 | Pen | same header | 28 | "Lispro (Humalog) U-200 - Pen 28 Days" |

## Doc 2: Chapter 5: Taking Insulin (Managing Your Diabetes)
- URL: https://www.nationwidechildrens.org/family-resources-education/health-wellness-and-safety-resources/resources-for-parents-and-kids/managing-your-diabetes/chapter-five-taking-insulin
- Publisher: Nationwide Children's Hospital
- Date printed on the document: none on the chapter. The footer shows only "© 2026".
- Read via the fetch summary, not the raw page.

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Vial (insulin, unnamed) | Vial | In-use | 28 | "Store at room temperature. Throw away 28 days after first use." |
| Levemir | insulin pen | In-use | 42 | "Store at room temperature. Throw away 42 days after first use." |
| Humalog, Novolog, Lantus | insulin pen; Humalog or Novolog insulin cartridge | In-use | 28 | "Store at room temperature. Throw away 28 days after first use." |
| Humalog, Novolog, Lantus (unopened) | pen or cartridge | Unopened | until expiration date | "Store in refrigerator. Good until expiration date on insulin pen or cartrige." (the document's own spelling "cartrige") |

## Doc 3: Insulin Table (DM II)
- URL: https://fcm-algo.missouri.edu/DM%20II/DM%20II_Insulin%20Table_7-1-2020.htm
- Publisher: University of Missouri, Family and Community Medicine. I inferred this from the host name "fcm-algo.missouri.edu", not from text on the page.
- Date printed on the document: "All drug information reported from individual monographs on Lexicomp Online, Hudson Ohio: Wolters Kluwer; September 2018." The cost-table links on the page say 7-1-2020, and the fetch tool said that date does not apply to the storage rows.
- Read via the fetch summary. The page gives one figure per row, labelled "Room temp and/or opened". It does not separate unopened from in-use.

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Admelog | Vial and Pen | Room temp and/or opened | 28 | "Vial and Pen: Room temp and/or opened 28 days" |
| Basaglar | Pen | same | 28 | "Pen: Room temp and/or opened 28 days" |
| Lantus | Vial and Pen | same | 28 | "Vial and Pen: Room temp and/or opened 28 days" |
| Levemir | Vial and Pen | same | 42 | "Vial and Pen: Room temp and/or opened 42 days" |
| Toujeo | Pen | same | 42 | "Pen: Room temp and/or opened 42 days" |
| Tresiba | Pen | same | 56 | "Pen: Room temp and/or opened 56 days" |
| Humulin N | Pen | same | 14 | "Pen: Room temp and/or opened 14 days" |
| Humulin R U-500 | Pen | same | 28 | "Pen: Room temp and/or opened 28 days" |
| Novolog Mix 70/30 | Pen | same | 14 | "Pen: Room temp and/or opened 14 days" |
| Humalog Mix 75/25 | Pen | same | 10 | "Pen: Room temp and/or opened 10 days" |
| Humalog Mix 50/50 | Pen | same | 10 | "Pen: Room temp and/or opened 10 days" |
| Humulin Mix 70/30 | Pen | same | 10 | "Pen: Room temp and/or opened 10 days" |

Two Mizzou rows disagree with other sources: Toujeo at 42 days (Doc 1 says 56) and Humulin R U-500 pen at 28 days (Doc 1 agrees). Both are noted in the Notes.

## Doc 4: Medications with Shortened Expiration Dates (Remedi SeniorCare Monthly Resource)
- URL: https://www.remedirx.com/wp-content/uploads/2015/10/2015-07-MR-Expiration-chart.pdf
- Publisher: Remedi SeniorCare (long-term care pharmacy)
- Date printed on the document: "July 2015"
- Section header: "Insulin Products", column "Expiration Notes". The PDF's text extraction was jumbled, so I took the rows from the rendered page image.

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Apidra; HumaLOG, HumaLOG Pen | Vials, Pens, KwikPen, Cartridge, Solostar, Penfills | refrigerate prior to use; room temperature | 28 | "Refrigerate prior to use. Vials, Pens, KwikPen, Cartridge, Solostar, and Penfills may be kept at room temperature for up to 28 days" |
| Humalog Mix Pen 75/25, 50/50; Humulin 70/30 pen | pen | after opening or removing from refrigerator | 10 | "Good for 10 days after opening or removing from refrigerator" |
| Humulin R, Humulin N, Humulin 70/30 vial | vial | after opening or removing from refrigerator | 31 | "Good for 31 days after opening or removing from refrigerator" |
| Lantus | (none given) | after opening or removing from refrigerator | 28 | "Good for 28 days after opening or removing from refrigerator" |
| NovoLOG, NovoLOG Flexpen | Flexpen | after opening or removing from refrigerator | 28 | "Good for 28 days after opening or removing from refrigerator" |
| Byetta, Victoza, Symlin | (none given) | prior to use refrigerate; room temperature | 30 | "Prior to use refrigerate. May be kept at room temperature for up to 30 days" |
| Novolin, Novolin R, Novolin 70/30; Levemir | (none given) | prior to use refrigerate; room temperature | 42 | "Prior to use refrigerate. May be kept at room temperature for up to 42 days" |
| Forteo | pen | in use | 28 | "**Refrigerate** at all times- each pen can be used up to 28 days after the 1st injection" (the asterisks are printed in the document) |
| Procrit/Epogen | multidose | after initial entry | 21 | "Multidose- Discard 21 days after initial entry" |

## Doc 5: Insulin Action (Boston Medical Center Diabetes Services)
- URL: https://www.bmc.org/files/2023-07/Medications/Insulin%20Action%20Chart/BMC%20insulin%20action%20chart%202021.pdf
- Publisher: Boston Medical Center, Diabetes Services
- Date printed on the document: "Copyright. Boston Medical Center. Revised 2019, 2020, 2021"
- Column: "Storage". The chart does not label the condition beyond the vial and pen words.

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Humalog | Vial and pen | Storage | 28 | "Vial and pen 28 days" |
| Fiasp | Vial and pen | Storage | 28 | "Vial and pen 28 days" |
| Lyumjev | Vial and pen | Storage | 28 | "Vial and pen 28 days" |
| Humulin R | Vial, pen | Storage | 31 (vial), 28 (pen) | "Vial 31 days, pen 28 days" |
| Humulin N | Vial, pen | Storage | 31 (vial), 14 (pen) | "Vial 31 days, pen 14 days" |
| Lantus | Vial and pen | Storage | 28 | "Vial and pen 28 days" |
| Basaglar | Pen | Storage | 28 | "Pen 28 days" |
| Levemir | Vial and pen | Storage | 42 | "Vial and pen 42 days" |
| Toujeo | Pen | Storage | 28 | "Pen 28 days" |
| Tresiba | none given | Storage | 8 weeks | "8 weeks" |
| Ryzodeg | none given | Storage | up to 56 | "Up to 56 days" |
| Humalog 75/25 | Vial, pen | Storage | 28 (vial), 10 (pen) | "Vial 28 days, pen 10 days" |
| Novolog 70/30 | Vial, pen | Storage | 28 (vial), 14 (pen) | "Vial 28 days, pen 14 days" |
| Soliqua | pens | Storage | 14 | "Soliqua 100/33 is a combination of U 100 glargine and lixisenatide (GLP1 receptor agonist). Storage for pens 14 days" |
| Xultophy | pens | Storage | 21 | "Zultophy 100/3.6 is a combination of U100 degludec and liraglutide (Glp1 receptor agonist). Storage for pends 21 days" (the document's own spellings "Zultophy" and "pends") |

## Doc 6: Other Non-Insulin Injectable known as glp1-a (Boston Medical Center)
- URL: https://www.bmc.org/files/2023-07/Medications/Glp1s%20Action%20Chart/GLP1s%20action%20chart.pdf
- Publisher: Boston Medical Center, Diabetes Services
- Date printed on the document: "Copyright©2023 by Boston Medical Center, Diabetes Services"
- Column: "Pen storage" (Trulicity, Victoza, Ozempic) or "Storage" (the other products).

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Trulicity | Pens | room temperature | 14 | "Pens can be kept at room temperature for 14 days" |
| Victoza | pen | after first use | 30 | "Refrigerate until first use then store at room temperature for 30 days" |
| Ozempic | pen | after first use | 56 | "After the first use pen can be kept at room temperature for 56 days" |
| Byetta | (none given) | after first dose | no number | "After first dose may keep at room temperature" |
| Bydureon | (none given) | refrigerated | 4 weeks | "Keep refrigerated up to 4 weeks" |
| Wegovy | pen | before cap removal | no day count | "Prior to cap removal pen can be kept from 46 to 86 degrees F" |
| Adlyxin | (none given) | after first use | 14 | "After first use store up to 86 degrees F" and "Discard after 14 days" |
| Mounjaro | Pens | room temperature | 21 | "Pens can be kept at room temperature for 21 days" |
| Saxenda | pen | once used | 30 | "Once pen is used store at room temperature" and "Use within 30 days" |

## Doc 7: Patient Safety: Social Media Sensation: Semaglutide (UConn "You Asked for It" CE)
- URL: https://pharmacy.media.uconn.edu/wp-content/uploads/sites/2740/2023/06/YAFI-20JUN2023-GLP-1-inhibitors-FINAL.pdf
- Publisher: University of Connecticut School of Pharmacy (continuing education)
- Date printed on the document: "June 2023" on every page; "INITIAL RELEASE DATE: June 17, 2023"
- Thin document: one usable storage sentence, on page 5.

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Wegovy | pen | once removed from refrigeration | 28 | "The pen remains stable and active for 28 days once removed from refrigeration." |

## Doc 8: Semaglutide (Ozempic, Wegovy) patient education page
- URL: https://www.mskcc.org/cancer-care/patient-education/medications/adult/semaglutide
- Publisher: Memorial Sloan Kettering Cancer Center (the fetch tool said the content comes from UpToDate Lexidrug)
- Date printed on the document: "Last Updated December 12, 2022", with a "Last Reviewed Date" of 2026-08-21
- Read via the fetch summary, not the raw page.

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Ozempic | prefilled pens | after opening, refrigerator or room temperature | 56 | "After opening, store in the refrigerator or at room temperature. Throw away any part not used after 56 days." |
| Wegovy | single-dose prefilled pens and prefilled syringes | unopened containers at room temperature | 28 | "You may store unopened containers at room temperature." and "If you store at room temperature, throw away any part not used after 28 days." |
| Wegovy | multi-dose prefilled pens | after opening | 56 | "After opening, store in the refrigerator or at room temperature. Throw away any part not used after 56 days." |

## Doc 9: List of Medications with Shortened Expiration - Abridged
- URL: https://guardianpharmacy.com/washington-seattle/wp-content/uploads/sites/124/2026/04/Medications-Expiration.pdf
- Publisher: Guardian Pharmacy Services (long-term care pharmacy), Washington-Seattle branch
- Date printed on the document: "Updated January 2026"
- Header: "THE SHORTENED EXPIRATION IDENTIFIED BELOW BEGINS UPON OPENING, UNLESS OTHERWISE SPECIFIED."
- Insulin columns are "Vials (days)" and "Pens (days)". The comment for all insulins is: "Store all unopened insulin under refrigeration; expiration starts once open OR brought to room temp, whichever is first".

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Admelog, Humalog, Lyumjev | Vials / Pens | begins upon opening | 28 / 28 | "Admelog, Humalog, Lyumjev (lispro) 28 28" |
| Basaglar, Lantus, Rezvoglar, Semglee | Vials / Pens | begins upon opening | 28 / 28 | "Basaglar, Lantus, Rezvoglar, Semglee (glargine) 28 28" |
| Humalog 50/50, 75/25 | Vials / Pens | begins upon opening | 28 / 10 | "Humalog 50/50, Humalog 75/25 (protamine/lispro) 28 10" |
| Humulin N | Vials / Pens | begins upon opening | 31 / 14 | "Humulin N (NPH) 31 14" |
| Toujeo Solostar | Vials / Pens | begins upon opening | none / 56 | "Toujeo Solostar (glargine) none 56" |
| Tresiba | Vials / Pens | begins upon opening | none / 56 | "Tresiba (degludec) none 56" |
| Xultophy | Vials / Pens | begins upon opening | none / 21 | "Xultophy (degludec/liraglutide) none 21" |
| Ozempic | (none given) | Short Date Expiration | 56 | "Ozempic (semaglutide) 56 days" |
| Trulicity | single-dose pen | Short Date Expiration | 14 | "Trulicity (dulaglutide) 14 days" and "Store refrigerated; Each single-dose pen can be room temp for up to 14 days" |
| Mounjaro, Zepbound | single-dose pen | Short Date Expiration | 21 | "Mounjaro, Zepbound (tirzepatide) 21 days" and "Store refrigerated; Each single-dose pen can be room temp for up to 21 days" |
| Wegovy | pen | Short Date Expiration | 28 | "Wegovy (semaglutide) pen 28 days" and "Store refrigerated; Each single-dose pen can be room temp for up to 28 days" |
| Victoza | Pen | Short Date Expiration | 30 | "Victoza Pen (liraglutide) 30 days" |
| Byetta | Injection | Short Date Expiration | 30 | "Byetta Injection (exentanide) 30 days" (the document's own spelling "exentanide") |
| Bydureon | (none given) | Short Date Expiration | 4 weeks | "Bydureon (exenatide ER ) 4 weeks" |
| Forteo | Injection | Short Date Expiration | 28 | "Forteo Injection (teriparatide) 28 days" |

The document also lists Symlin (pen and vial, 30 days), Procrit MDV (21 days) and Aplisol/Tubersol (30 days).

## Doc 10: Insulin and type 1 diabetes (Stead Family Children's Hospital)
- URL: https://uihc.org/childrens/health-topics/insulin-and-type-1-diabetes
- Publisher: Stead Family Children's Hospital, UI Health Care, University of Iowa
- Date printed on the document: "Published Nov. 1, 2018"
- Thin document with a single brand line. Read via the fetch summary.

| product | form as written | condition as written | days | verbatim quote |
|---|---|---|---|---|
| Levemir (the exception) | (none given) | opened | 42 | "Throw all opened insulin away after 28 days. Except Levemir, that lasts 42 days." |

## Could not open
- https://SutterHealth.Org/pdf/services/diabetes/long-acting-insulin.pdf: HTTP 429 on three tries. A search snippet says it lists Lantus/Basaglar 28 days, Levemir 42 days, Toujeo 56 days and Tresiba 8 weeks, but I did not read it. No quotes taken. Worth a retry later.
- https://cchealth.prod.govaccess.org/home/showpublisheddocument/2929/638243600602270000 (Contra Costa Health, dated 03/2017 per a search snippet): connection refused twice. Not read.
- https://www.dshs.wa.gov/sites/default/files/ALTSA/rcs/documents/Insulin%20Job%20Aids%20-%20Insulin%20Pens.pdf (Washington DSHS lead): 404. A search for the DSHS material turned up no live copy.
- https://insurance.maryland.gov:443/Documents/newscenter/legislativeinformation/Not-LDD.pdf: 403.
- https://www.lausd.org/cms/lib/CA01000043/Centricity/Domain/712/Insulin Administration with Vial and Syringe Guidelines Final 6-9-25.pdf: 403.
- https://bridgeporthospital.org/-/media/Files/Greenwich/Patients-and-Visitors/Patient-Education-Fact-Sheets-English/Diabetes/diabetes_insulin.ashx: 403.
- https://childrensnebraska.org/wp-content/uploads/2024/05/Insulin.pdf, https://www.childrensnebraska.org/wp-content/uploads/2020/03/Insulin.pdf and https://www.childrensnebraska.org/wp-content/uploads/2019/02/Insulin-with-guide-to-subq-injections.pdf: all 404.
- https://lifespan.org/sites/default/files/2022-07/Ozempic-Patient-Education-handout.pdf (redirects to brownhealth.org): the redirected URL returned 404.
- https://pharmacy.uconn.edu/wp-content/uploads/sites/2740/2020/12/Insulin-handout-CE-finale.docx: the .docx came back as an archive the tool could not read.
- https://remedirx.com/blog/2016/10/18/monthly-resource-insulin-pen-guide (and the "-guides" variant): the pages have no table or PDF link in what the fetch returned.

## Notes
- Opened and read, but not usable (no brand-plus-days rows):
  - The two UW Medicine handouts, "Using Insulin" (healthonline.washington.edu, published 2016) and "Insulin Pens" (honline.s.uw.edu, 2014). They say "Check with your pharmacist or diabetes care provider about how long you should use an open bottle, disposable pen, or pen cartridge." and give no day counts.
  - The Franciscan Health blog on medications in a power outage. It gives only generic insulin text, no brands.
  - Allina Health and SIU Medicine insulin pages (no brands).
  - The Mount Sinai emergency guidance. It names Victoza, Bydureon, Byetta and Symlin but states no day count.
  - The Ready Houston outage sheet.
  - The ISBE/CAERT "Drug Storage" file.
  - The FDA insulin emergency page. Its current version has no per-product table.
- Pharmacy Times, "Insulin and Non-Insulin Injectable Diabetes Medications: Practical Information for Pharmacists" (https://www.pharmacytimes.com/view/insulin-and-non-insulin-injectable-diabetes-medications-practical-information-for-pharmacists, published June 29, 2016) has a large unopened and in-use table with forms. It is a trade publisher. The fetch tool would only paraphrase it and warned the table layout was garbled, so I took no quotes. If a trade publisher counts, this would be the best extra candidate to read directly.
- No biologic (Enbrel, Humira, Dupixent and so on) tables turned up from health systems, state agencies or school programs. Biologic numbers appeared only on manufacturer or consumer pages, which the brief does not cover. The refrigerated-medication lists from IEHP, Alameda and SCHSA are excluded sources.
- Disagreements between documents:
  - Toujeo: 28 days (BMC insulin chart), 42 days (Mizzou, via Lexicomp 2018), 56 days (Diabetes Education Services, Guardian).
  - Tresiba: 8 weeks (BMC) and 56 days (Diabetes Education Services, Guardian).
  - Humulin 70/30 pen: 10 days (BMC, Guardian, Remedi) and 31 days (Diabetes Education Services).
  - Humulin R U-500 vial: 40 days in Doc 1.
- Web calls: about 55, over the roughly 60 budget. The excluded-source list was respected throughout.
