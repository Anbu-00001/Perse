import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, DynamicTable, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Strong, Text, Textfield, User, Select, Link, Toggle, Label, Tabs, TabList, Tab, TabPanel } from '@forge/react';
import { invoke, rovo, view } from '@forge/bridge';
import { matchPhrase, countedLine, badge, productName, changeRow, whereOnPage, nextStep, asksOwners } from './summary.js';
import { pageUrl } from './page-url.js';
import { LEAVES } from './leaves.js';
import { rowLine } from './rows.js';
import { groupRepeats } from './group.js';
import { askSpace } from './agent.js';
import { NO_ANSWER, asker, listOf } from './ask.js';

// A failed call says so instead of leaving a spinner (review 30). The long ones below catch it themselves.
const ask = asker(invoke);

// The site's address, read once when the screen loads (App), for links to pages.
let site = '';
const PageLink = ({ id, title }) => <Link href={pageUrl(site, id)} openNewTab>{title ?? `Page ${id}`}</Link>;

// The same state names as the byline, the audit page and Rovo (summary.js).
// One row per wrong number on a page, however many times the page repeats it (as the popup's cards do).
const rowsOf = (list) => { const groups = groupRepeats(list); const where = whereOnPage(groups.map((g) => g.f)); return groups.map(({ f, ids }, i) => ({
  key: `${f.pageId}-${f.id}-${i}`,
  cells: [
    { key: 'page', content: <PageLink id={f.pageId} title={f.pageTitle} /> },
    { key: 'product', content: productName(f, '—') },
    { key: 'number', content: ids.length > 1 ? `${f.raw} (${ids.length} places)` : f.raw },
    { key: 'state', content: <Lozenge appearance={badge(f).appearance}>{badge(f).label}</Lozenge> },
    { key: 'what', content: `${where[i] ?? ''}${rowLine(f)}` },
  ],
})); };
const head = { cells: ['Page', 'Product', 'Number', 'State', 'What the label says'].map((c) => ({ key: c.toLowerCase(), content: c })) };

function Products({ count }) {
  const [name, setName] = useState('');
  const [found, setFound] = useState(null);
  const [mine, setMine] = useState([]);
  const [msg, setMsg] = useState('');
  const [admin, setAdmin] = useState(false);
  const [removed, setRemoved] = useState([]);
  const reload = () => { ask('listProducts').then((r) => setMine(listOf(r))); ask('getSettings').then((r) => { setAdmin(r.canAdmin === true); setRemoved(r.removed ?? []); }); };
  useEffect(() => { reload(); }, []);
  const search = async () => { setMsg(''); const r = await ask('searchProducts', { name }); if (r.error) setMsg(r.error); setFound(r.results ?? []); };
  const add = async (setId) => { const r = await ask('addProduct', { setId }); setMsg(r.error ?? `Added ${r.added.names[0]}. Use "Check every page" to re-read pages that name it.`); reload(); };
  const remove = async (setId) => { const r = await ask('removeProduct', { setId }); if (r.error) setMsg(r.error); reload(); };
  return (
    <Stack space="space.100">
      <Heading as="h2">Products</Heading>
      <Text>Perse knows {count} products. Add another by finding its label on DailyMed; Perse reads the brand and generic names from the label itself.</Text>
      {admin ? null : <Text>Only a Confluence administrator can add or remove products.</Text>}
      <Inline space="space.100" alignBlock="center">
        <Textfield name="product" placeholder="Product name, e.g. Humira" value={name} onChange={(e) => setName(e.target.value)} />
        <Button onClick={search}>Find label</Button>
      </Inline>
      {msg ? <SectionMessage appearance="information"><Text>{msg}</Text></SectionMessage> : null}
      {found ? (
        <DynamicTable
          head={{ cells: ['Label', 'Versions', 'Published', ''].map((c, i) => ({ key: `h${i}`, content: c })) }}
          rows={found.map((r) => ({ key: r.setId, cells: [{ key: 't', content: r.title }, { key: 'v', content: String(r.version) }, { key: 'p', content: r.published }, { key: 'a', content: admin ? <Button appearance="subtle" onClick={() => add(r.setId)}>Add</Button> : '' }] }))}
          emptyView="No label with that name on DailyMed."
        />
      ) : null}
      {mine.length ? (
        <DynamicTable
          head={{ cells: ['Added product', 'Generic', 'Added by', 'When', ''].map((c, i) => ({ key: `m${i}`, content: c })) }}
          rows={mine.map((e) => ({ key: e.setId, cells: [{ key: 'n', content: e.names.join(', ') }, { key: 'g', content: (e.generics ?? []).join(', ') || '—' }, { key: 'b', content: e.addedBy ? <User accountId={e.addedBy} /> : '—' }, { key: 'w', content: e.addedAt?.slice(0, 10) ?? '' }, { key: 'r', content: admin ? <Button appearance="subtle" onClick={() => remove(e.setId)}>Remove</Button> : '' }] }))}
        />
      ) : null}
      {removed.length ? (
        <DynamicTable
          head={{ cells: ['Removed product', 'Removed by', 'When'].map((c, i) => ({ key: `r${i}`, content: c })) }}
          rows={removed.slice().reverse().map((e, i) => ({ key: `${e.setId}-${i}`, cells: [{ key: 'n', content: (e.names ?? []).join(', ') || e.setId }, { key: 'b', content: e.by ? <User accountId={e.by} /> : '—' }, { key: 'w', content: e.at?.slice(0, 10) ?? '' }] }))}
        />
      ) : null}
    </Stack>
  );
}

function LookUp() {
  const [n, setN] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { ask('getSettings').then((r) => { if (r.error) { setErr(r.error); return; } setN(r.lookup ?? { on: true }); setAdmin(r.canAdmin === true); }); }, []);
  if (!n) return null;
  const flip = async () => { const r = await ask('setLookup', { on: !n.on }); if (r.error) setErr(r.error); else setN(r.lookup); };
  return (
    <Stack space="space.100">
      <Heading as="h2">Look up medicines Perse does not hold</Heading>
      <Inline space="space.100" alignBlock="center">
        <Toggle id="look-up" isChecked={n.on} isDisabled={!admin} onChange={flip} />
        <Label labelFor="look-up">When a question names a medicine Perse does not hold, search DailyMed for that name</Label>
      </Inline>
      {admin ? null : <Text>Only a Confluence administrator can turn this on or off.</Text>}
      {err ? <SectionMessage appearance="warning"><Text>{err}</Text></SectionMessage> : null}
      <Text>On by default. Perse sends DailyMed at most two words of the question, never question words or a word that reads as a person ("Maria asked", "Maria's"). Off: such questions get "Perse could not tell which medicine".</Text>
      {n.at ? <Text>Turned {n.on ? 'on' : 'off'} by {n.by ? <User accountId={n.by} /> : 'someone'} on {n.at.slice(0, 10)}.</Text> : null}
    </Stack>
  );
}

function GenericNames() {
  const [n, setN] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { ask('getSettings').then((r) => { if (r.error) { setErr(r.error); return; } setN(r.names ?? { generic: false }); setAdmin(r.canAdmin === true); }); }, []);
  if (!n) return null;
  const flip = async () => { const r = await ask('setNames', { generic: !n.generic }); if (r.error) setErr(r.error); else setN(r.names); };
  return (
    <Stack space="space.100">
      <Heading as="h2">Show medicines by generic name</Heading>
      <Inline space="space.100" alignBlock="center">
        <Toggle id="generic-names" isChecked={n.generic} isDisabled={!admin} onChange={flip} />
        <Label labelFor="generic-names">Name medicines by generic name and strength, never by brand</Label>
      </Inline>
      {admin ? null : <Text>Only a Confluence administrator can turn this on or off.</Text>}
      {err ? <SectionMessage appearance="warning"><Text>{err}</Text></SectionMessage> : null}
      <Text>Off by default. On: what Perse shows, its answers in Rovo, its comments and its page-history notes say "insulin glargine U-300 pen", not the brand. For teams whose pages may not name another company's brand. Two labels with the same generic name and strength are told apart by the start of their DailyMed set id. Pages Perse writes keep the label's names, so it can check them again.</Text>
      {n.at ? <Text>Turned {n.generic ? 'on' : 'off'} by {n.by ? <User accountId={n.by} /> : 'someone'} on {n.at.slice(0, 10)}.</Text> : null}
    </Stack>
  );
}

function TellOwners() {
  const [n, setN] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { ask('getSettings').then((r) => { if (r.error) { setErr(r.error); return; } setN(r.notify); setAdmin(r.canAdmin === true); }); }, []);
  if (!n) return null;
  const flip = async () => { const r = await ask('setNotify', { on: !n.on }); if (r.error) setErr(r.error); else setN(r.notify); };
  return (
    <Stack space="space.100">
      <Heading as="h2">Tell page owners</Heading>
      <Inline space="space.100" alignBlock="center">
        <Toggle id="tell-owners" isChecked={n.on} isDisabled={!admin} onChange={flip} />
        <Label labelFor="tell-owners">When a check finds a wrong number, post one comment on the page that mentions its owner and last editor</Label>
      </Inline>
      {admin ? null : <Text>Only a Confluence administrator can turn this on or off.</Text>}
      {err ? <SectionMessage appearance="warning"><Text>{err}</Text></SectionMessage> : null}
      <Text>Off by default. Each number is announced once; the daily label watch uses this too, so a page that a label change made wrong tells its owner the same day.</Text>
      {n.at ? <Text>Turned {n.on ? 'on' : 'off'} by {n.by ? <User accountId={n.by} /> : 'someone'} on {n.at.slice(0, 10)}.</Text> : null}
    </Stack>
  );
}

// The comment to a page's owner is off until an administrator chooses; asked here once, because
// otherwise nobody hears that a label change made a page wrong (review 28).
function AskOwners() {
  const [n, setN] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { ask('getSettings').then((r) => { if (asksOwners(r)) setN(r.notify); }, () => {}); }, []);
  if (!n) return null;
  if (n.at) return n.on ? <SectionMessage appearance="success"><Text>On. Perse posts one comment for each wrong number. Turn it off under Settings.</Text></SectionMessage> : null;
  const choose = async (on) => { const r = await ask('setNotify', { on }); if (r.error) setErr(r.error); else setN(r.notify); };
  return (
    <SectionMessage appearance="warning" title="Who should hear when a label change makes a page wrong?">
      <Text>Perse shows it here and in the line under the page's title, with nothing to set up. It can also tell the page's owner: one comment on the page that mentions them and the last editor.</Text>
      <Inline space="space.100">
        <Button appearance="primary" onClick={() => choose(true)}>Tell page owners</Button>
        <Button appearance="subtle" onClick={() => choose(false)}>Not now</Button>
      </Inline>
      {err ? <Text>{err}</Text> : null}
    </SectionMessage>
  );
}

function Chart() {
  const [spaces, setSpaces] = useState([]);
  const [products, setProducts] = useState([]);
  const [space, setSpace] = useState(null);
  const [picked, setPicked] = useState([]);
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState('');
  useEffect(() => { ask('mySpaces').then((r) => setSpaces(listOf(r))); ask('chartProducts').then((r) => setProducts(listOf(r))); }, []);
  return (
    <Stack space="space.100">
      <Heading as="h2">Make a storage chart</Heading>
      <Text>Writes a new page, as you, with the storage numbers from each product's current FDA label (up to 6 products at a time), each with the label sentence and version. Perse checks every row against the label before writing it; a row it cannot confirm is listed as "see the label" instead of a number. Perse then checks the page like any other, so a label change later is flagged with the version that changed it.</Text>
      <Inline space="space.100" alignBlock="center">
        <Select isMulti placeholder="Products" options={products.map((p) => ({ label: p.name, value: p.setId }))} onChange={(o) => setPicked((o ?? []).map((x) => x.value))} />
        <Select placeholder="Space" options={spaces.map((sp) => ({ label: sp.name, value: sp.id }))} onChange={(o) => setSpace(o?.value ?? null)} />
        <Button isDisabled={!space || !picked.length || busy} onClick={async () => { setBusy(true); setOut(null); try { for (const [i, setId] of picked.entries()) { setStep(`Reading label ${i + 1} of ${picked.length}`); await invoke('prepareChart', { setId }); } setStep('Writing the page'); setOut(await invoke('makeChart', { spaceId: space, setIds: picked })); } catch (e) { setOut({ error: NO_ANSWER }); } finally { setBusy(false); setStep(''); } }}>Write the chart</Button>
      </Inline>
      {busy ? <Inline space="space.100" alignBlock="center"><Spinner label={step || "Working"} /><Text>{step}</Text></Inline> : null}
      {out?.error ? <SectionMessage appearance="warning"><Text>{out.error}</Text></SectionMessage> : null}
      {out?.ok ? <Text>Wrote “{out.title}”: {out.rows} rows{out.left ? `, ${out.left} to read on the label` : ''}{out.failed?.length ? `; DailyMed did not answer for ${out.failed.join(', ')}` : ''}. {out.url ? <Link href={out.url}>Open it</Link> : null}</Text> : null}
    </Stack>
  );
}

function Audit() {
  const [spaces, setSpaces] = useState([]);
  const [space, setSpace] = useState(null);
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { ask('mySpaces').then((r) => setSpaces(listOf(r))); }, []);
  return (
    <Stack space="space.100">
      <Heading as="h2">Storage audit</Heading>
      <Text>Writes one private page, as you, in the space you pick (only you can see it until you share it, because it may list pages others cannot open), listing every storage number on that space's pages you can open: the FDA label version it was checked against and when, and every change, hand check and "not a drug number" mark, with who and when. Making it again adds a page version, so the page history keeps each earlier audit.</Text>
      <Inline space="space.100" alignBlock="center">
        <Select placeholder="Space" options={spaces.map((sp) => ({ label: sp.name, value: sp.id }))} onChange={(o) => setSpace(o?.value ?? null)} />
        <Button isDisabled={!space || busy} onClick={async () => { setBusy(true); setOut(null); try { setOut(await invoke('makeAudit', { spaceId: space })); } catch (e) { setOut({ error: NO_ANSWER }); } finally { setBusy(false); } }}>Make the audit page</Button>
      </Inline>
      {out?.error ? <SectionMessage appearance="warning"><Text>{out.error}</Text></SectionMessage> : null}
      {out?.ok ? <Text>Wrote “{out.title}”: {out.counts.numbers} numbers on {out.counts.pages} pages{out.counts.left ? ` (${out.counts.left} pages left out)` : ''}. {out.url ? <Link href={out.url}>Open it</Link> : null}</Text> : null}
    </Stack>
  );
}

function Sample({ onCreated }) {
  const [spaces, setSpaces] = useState([]);
  const [space, setSpace] = useState(null);
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const [rovoOn, setRovoOn] = useState(false);
  useEffect(() => { ask('mySpaces').then((r) => setSpaces(listOf(r))); rovo.isEnabled().then((x) => setRovoOn(x === true)).catch(() => {}); }, []);
  // A new space or a new click clears the last result (live run 2026-12-05: a
  // 404 from one space stayed on screen after the sample was made in another).
  const create = async () => {
    setBusy(true); setOut(null);
    try { const r = await invoke('createSample', { spaceId: space }); setOut(r); if (r?.ok) onCreated?.(r); }
    catch (e) { setOut({ error: NO_ANSWER }); }
    finally { setBusy(false); }
  };
  return (
    <Stack space="space.100">
      <Heading as="h2">Try it on a sample</Heading>
      <Text>Writes six pages, as you: five made-up medical-information and patient-support pages (a standard response, a call guide, training, an app spec, an excursion answer) and a real pharmacy's insulin chart typed as printed. The company is fictional; the medicines and their labels are real.</Text>
      <Text>{LEAVES}</Text>
      <Inline space="space.100" alignBlock="center">
        <Select placeholder="Space" options={spaces.map((sp) => ({ label: sp.name, value: sp.id }))} onChange={(o) => { setSpace(o?.value ?? null); setOut(null); }} />
        <Button isDisabled={!space || busy} onClick={create}>Create the sample</Button>
        {busy ? <Spinner label="Writing the pages" /> : null}
      </Inline>
      {out?.error ? <SectionMessage appearance="warning"><Text>{out.error}</Text></SectionMessage> : null}
      {out?.ok ? <Text>Created “{out.title}” and {out.pages} pages under it. {out.start?.url ? 'Start with ' : null}{out.start?.url ? <Link href={out.start.url}>{out.start.title}</Link> : null}{out.start?.url ? ' and click Perse under its title. ' : null}{out.url ? <Link href={out.url}>Open the parent page</Link> : null}{out.url ? '.' : null} The line under each page's title shows its result within a few minutes.</Text> : null}
      {out?.ok && rovoOn && out.spaceKey ? <Inline><Button appearance="primary" onClick={() => rovo.open(askSpace(out.spaceKey)).catch(() => {})}>Ask Perse in Rovo: what is out of date here?</Button></Inline> : null}
    </Stack>
  );
}

// Paste any line and see what Perse says, without making a page. The starters
// are lines like ones found in public (live-checked 2026-12-05 and 2026-12-11).
// Each `expect` is made of parts of Perse's own reply, separated by "; ", so
// test/starters.test.js can run every button on saved FDA files and fail when
// a promise here stops matching what Perse says.
export const STARTERS = [
  { label: 'A drug page', text: 'Simlandi pens may be kept at room temperature for up to 14 days.', expect: 'Wrong: waste; the label says 30 days' },
  { label: 'A health plan chart', text: 'Enbrel: may store at room temperature (up to 77°F) for up to 14 days.', expect: 'Which one?; 14 days is right only for dose tray, multiple-dose vial' },
  { label: 'A nurse handout', text: 'NovoLog vials can be used for 42 days after opening.', expect: 'Wrong: patient risk; the label says 28 days' },
  { label: 'Not a medicine', text: 'Backups of the shared drive are retained for 30 days.', expect: 'no medicine it holds in this text, so nothing was checked' },
];
function CheckText() {
  const [text, setText] = useState('');
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  // The spinner must end even when the call fails (live run 2026-12-05).
  const run = async (t) => {
    setBusy(true); setOut(null);
    try { setOut(await invoke('checkAnyText', { text: t })); }
    catch (e) { setOut({ error: `${NO_ANSWER} It continues where it stopped.` }); }
    finally { setBusy(false); }
  };
  return (
    <Stack space="space.100">
      <Heading as="h2">Check any text</Heading>
      <Text>Paste a line from any chart, answer or AI reply. Perse checks it against the FDA label the way it checks a page; nothing is saved. Or try one of these (each says what you should see):</Text>
      <Inline space="space.100">{STARTERS.map((s) => <Button key={s.label} onClick={() => { setText(s.text); run(s.text); }}>{s.label}</Button>)}</Inline>
      <Textfield value={text} onChange={(e) => setText(e.target.value)} placeholder="Lantus pen, once opened: keep at room temperature for up to 28 days." />
      <Button appearance="primary" isDisabled={!text.trim() || busy} onClick={() => run(text)}>Check</Button>
      {busy ? <Spinner label="Reading the label" /> : null}
      {STARTERS.find((s) => s.text === text) ? <Text>{`You should see: ${STARTERS.find((s) => s.text === text).expect}.`}</Text> : null}
      {out ? (out.error ? <SectionMessage appearance="error"><Text>{out.error}</Text></SectionMessage> : String(out.text).split('\n\n').map((p, i) => <Text key={i}>{p}</Text>)) : null}
    </Stack>
  );
}

// Every storage number the FDA labels changed, from Perse's dated copy of DailyMed.
// Change one out-of-date number from the Label changes list: a first click
// shows what will change, a second makes the edit, as the person who clicked.
function ListFix({ page }) {
  const [step, setStep] = useState('idle');
  const [msg, setMsg] = useState('');
  const to = `${page.to} ${page.to === 1 ? 'day' : 'days'}`;
  if (step === 'done') return <Text>{msg}</Text>;
  if (step === 'ask') {
    return (
      <Inline space="space.100">
        <Button appearance="primary" onClick={async () => {
          setStep('busy');
          const r = await ask('fixFromList', { pageId: page.pageId, findingId: page.findingId });
          setMsg(r.error ? `Not changed: ${r.error}` : `Changed ${r.from} to ${r.to}; the page history names the label version.`);
          setStep('done');
        }}>{`Change ${page.from ?? 'it'} to ${to}`}</Button>
        <Button appearance="subtle" onClick={() => setStep('idle')}>Cancel</Button>
      </Inline>
    );
  }
  return <Button isDisabled={step === 'busy'} onClick={() => setStep('ask')}>{`Use the label's ${to}`}</Button>;
}

// A call that failed: what happened, and a way on.
function TryAgain({ text, again }) {
  return <SectionMessage appearance="warning"><Stack space="space.050"><Text>{text}</Text><Inline shouldWrap><Button onClick={again}>Try again</Button></Inline></Stack></SectionMessage>;
}

function LabelHistory() {
  const [h, setH] = useState(null);
  const [spaces, setSpaces] = useState([]);
  const [space, setSpace] = useState(null);
  const [replay, setReplay] = useState(null);
  const [busy, setBusy] = useState(false);
  // The row whose Replay was clicked: its result shows beside the button too (first-use walk 2026-12-15).
  const [ranAt, setRanAt] = useState(null);
  const read = () => { setH(null); ask('labelHistory').then(setH); };
  useEffect(() => { read(); ask('mySpaces').then((r) => setSpaces(listOf(r))); }, []);
  if (!h) return <Spinner label="Reading the label history" />;
  if (h.error) return <TryAgain text={h.error} again={read} />;
  const run = async (c, index) => {
    setBusy(true); setReplay(null); setRanAt(index);
    try { setReplay(await invoke('replayChange', { spaceId: space, index, setId: c.setId, version: c.version })); }
    catch (e) { setReplay({ error: NO_ANSWER }); }
    finally { setBusy(false); }
  };
  return (
    <Stack space="space.100">
      <Heading as="h2">{`Storage numbers the labels changed (${h.changes.length})`}</Heading>
      <Text>From Perse's copy of DailyMed{h.builtAt ? ` (read ${h.builtAt.slice(0, 10)})` : ''}, for the products Perse knows. Dates are when DailyMed published the version. A line that gives two numbers, or that only one version has, is left out.</Text>
      <Text><Strong>Replay a real label change.</Strong> The daily watch acts only when DailyMed publishes a new version, which may not happen while you try Perse. Replay writes one test page, as you, with the number the older version gave, records it as checked against that version, and runs the same re-check the watch runs. The page, the line under its title and the list above say “replay”.</Text>
      <Inline space="space.100" alignBlock="center">
        <Select placeholder="Space for the test page" options={spaces.map((sp) => ({ label: sp.name, value: sp.id }))} onChange={(o) => { setSpace(o?.value ?? null); setReplay(null); }} />
        {busy ? <Spinner label="Writing the replay page" /> : null}
        {space ? null : <Text>Pick a space first; then each row's Replay button works.</Text>}
      </Inline>
      {replay?.error ? <SectionMessage appearance="warning"><Text>{replay.error}</Text></SectionMessage> : null}
      {replay?.ok ? <Text>Created “{replay.title}”. {replay.url ? <Link href={replay.url}>Open it</Link> : null}{replay.url ? ': ' : ''}the line under its title shows the re-check within a minute.</Text> : null}
      <DynamicTable
        head={{ cells: ['Product, form and condition', 'Change', 'Label version', 'Pages here still giving the old number', 'The label\'s words', 'Replay'].map((c) => ({ key: c, content: c })) }}
        rows={h.changes.map((c, i) => { const r = changeRow(c); return { key: `${c.setId}-${c.version}-${i}`, cells: [
          { key: 'w', content: r.what }, { key: 'c', content: r.change }, { key: 'v', content: r.version },
          { key: 'p', content: c.pages.length ? <Stack>{c.pages.map((p) => <Stack key={p.pageId} space="space.050"><PageLink id={p.pageId} title={p.title} />{p.findingId ? <ListFix page={p} /> : null}</Stack>)}</Stack> : 'none' }, { key: 'q', content: r.words }, { key: 'r', content: <Stack space="space.050"><Button isDisabled={!space || busy} onClick={() => run(c, i)}>Replay</Button>{ranAt === i && busy ? <Spinner label="Writing the replay page" /> : null}{ranAt === i && replay?.ok ? <Text>Created. {replay.url ? <Link href={replay.url}>Open it</Link> : null}</Text> : null}{ranAt === i && replay?.error ? <Text>{replay.error}</Text> : null}</Stack> },
        ] }; })}
        rowsPerPage={10}
        emptyView="No changes found."
      />
    </Stack>
  );
}

// The chart writer and the audit page: folded, so the Tools tab opens on the two
// things a first visit needs (review 12: "a lot of extra tools").
function MoreTools() {
  const [open, setOpen] = useState(false);
  return open
    ? <Stack space="space.200"><Chart /><Audit /></Stack>
    : <Button appearance="subtle" onClick={() => setOpen(true)}>More tools: make a storage chart, storage audit</Button>;
}

// One row per label read: folded, because only the version matters day to day.
function LabelsRead({ labels }) {
  const [open, setOpen] = useState(false);
  if (!labels.length) return <Text>No labels read yet.</Text>;
  return open
    ? <DynamicTable head={{ cells: ['Label', 'Version', 'Published'].map((c) => ({ key: c, content: c })) }} rows={labels.map((l) => ({ key: l.setId, cells: [{ key: 't', content: l.title }, { key: 'v', content: String(l.version ?? '') }, { key: 'p', content: l.publishedDate ?? '—' }] }))} />
    : <Button appearance="subtle" onClick={() => setOpen(true)}>{`Show the ${labels.length} labels read`}</Button>;
}

const WHAT_IT_IS = 'Storage and handling numbers in this site, checked against the FDA label version they came from.';

function App() {
  const [data, setData] = useState(null);
  const [note, setNote] = useState('');
  // The Label changes list reads every page record again, so it loads when its tab is first opened.
  const [historyOpen, setHistoryOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  // A failed read keeps what is on the screen and says so; on a first load there is only the way out.
  const load = async (where) => {
    setFailed(false);
    const [d] = await Promise.all([ask('overview'), where]);
    if (d?.error) setFailed(true); else setData(d);
  };
  // Right after Create the sample the counts are still 0 (outside test, 2026-12-19): say the pages are being
  // checked, and read the overview once more a minute later (one extra read, not a poll).
  const [made, setMade] = useState(null);
  const sampleMade = (r) => { setMade(r); setTimeout(() => load(), 60000); };
  // Both at once, and the page's name and what it is doing from the first moment (an outside person
  // waited 18 seconds in front of a lone spinner, 2026-12-19).
  useEffect(() => {
    const where = view.getContext().then((c) => { site = c.siteUrl ?? ''; }, () => {});
    load(where);
  }, []);
  if (!data) return (
    <Stack space="space.200">
      <Heading as="h1">Perse</Heading>
      <Text>{WHAT_IT_IS}</Text>
      {failed
        ? <TryAgain text="Perse could not read this site's results in time." again={() => load()} />
        : <Inline space="space.100" alignBlock="center"><Spinner label="Loading" /><Text>Reading the results of every checked page on this site. The first time can take half a minute.</Text></Inline>}
      <Text>To check a page now, open it: the line under its title gives its result.</Text>
    </Stack>
  );
  return (
    <Stack space="space.200">
      <Heading as="h1">Perse</Heading>
      <Text>{WHAT_IT_IS}</Text>
      <SectionMessage appearance="discovery"><Text><Strong>Next: </Strong>{nextStep(data, made)}</Text></SectionMessage>
      {data.numbers ? <AskOwners /> : null}
      <Inline space="space.300" rowSpace="space.050" alignBlock="baseline" shouldWrap>
        <Text><Strong>{data.open.length}</Strong> {matchPhrase(data.open.length, data)}</Text>
        <Text><Strong>{data.manual.length}</Strong> {data.manual.length === 1 ? 'needs' : 'need'} manual verification</Text>
        <Text><Strong>{data.current}</Strong> right</Text>
      </Inline>
      <Inline space="space.100">
        <Button onClick={async () => { const r = await ask('checkSite'); setNote(r.error ?? `Queued ${r.spaces} spaces. Refresh in a minute.`); }}>Check every page</Button>
        <Button onClick={async () => { const r = await ask('watchNow'); setNote(r.error ? r.error : r.recent ? 'A label check was asked for in the last 10 minutes. Refresh in a minute to see it.' : 'Label check queued. Refresh in a minute.'); }}>Check labels for changes now</Button>
        <Button appearance="subtle" onClick={() => load()}>Refresh</Button>
      </Inline>
      {failed ? <TryAgain text="Perse could not read this site's results in time. What you see is from the last read." again={() => load()} /> : null}
      {note ? <SectionMessage appearance="information"><Text>{note}</Text></SectionMessage> : null}
      {data.cut ? <SectionMessage appearance="warning"><Text>{data.cut}</Text></SectionMessage> : null}
      {/* A new site has nothing checked yet: the sample is the first thing to try. */}
      {data.numbers === 0 ? <Sample onCreated={sampleMade} /> : null}
      <Tabs id="perse-overview" onChange={(i) => { if (i === 1) setHistoryOpen(true); }}>
        <TabList>
          <Tab>{`Needs attention (${data.open.length + data.manual.length})`}</Tab>
          <Tab>{`Label changes (${(data.changes ?? []).length} on your pages)`}</Tab>
          <Tab>Tools</Tab>
          <Tab>Settings</Tab>
        </TabList>
        <TabPanel>
          <Box paddingBlockStart="space.200">
          <Stack space="space.150">
            <Heading as="h2">Don't match the label</Heading>
            <DynamicTable head={head} rows={rowsOf(data.open)} emptyView="Nothing on the pages you can open disagrees with its label." />
            <Heading as="h2">Needs Manual Verification</Heading>
            <DynamicTable head={head} rows={rowsOf(data.manual)} emptyView="Nothing waiting." rowsPerPage={20} />
            <Heading as="h2">Marked "not a drug number"</Heading>
            <DynamicTable
              head={{ cells: ['Page', 'Product', 'Number', 'Marked by', 'When', 'Reason'].map((c, i) => ({ key: `d${i}`, content: c })) }}
              rows={(data.dismissed ?? []).map((d, i) => ({ key: `${d.pageId}-${d.id}-${i}`, cells: [{ key: 'p', content: <PageLink id={d.pageId} title={d.pageTitle} /> }, { key: 'pr', content: d.product?.name ?? '—' }, { key: 'n', content: d.raw ?? '—' }, { key: 'b', content: d.by ? <User accountId={d.by} /> : '—' }, { key: 'w', content: d.at?.slice(0, 10) ?? '' }, { key: 'r', content: d.reason ?? '—' }] }))}
              emptyView="Nothing marked."
            />
            <Text>{countedLine(data)}</Text>
          </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.200">
          <Stack space="space.150">
            {historyOpen ? <LabelHistory /> : null}
            <Heading as="h2">Pages checked again after a label change</Heading>
            <Text>Each day Perse asks DailyMed for new versions of the labels your pages use. When one appears, the pages that relied on the older version are checked again, without anyone opening or editing them.</Text>
            <Text>{data.watch ? `Last run ${new Date(data.watch.at).toLocaleString()}: ${data.watch.labelsChecked} labels checked, ${data.watch.changed.length} changed.` : 'The daily label watch has not run on this site yet. It runs once a day; Check labels for changes now, above, runs it at once.'}</Text>
            {(data.reopened ?? []).length
              ? data.reopened.map((r) => (
                <Stack key={`${r.day}-${r.title}-${r.to}`} space="space.050">
                  <Text>{r.replay ? <Strong>Replay, </Strong> : null}{r.day}: the {r.title} label, version {r.from} → {r.to}. {r.pages ? `${r.pages} ${r.pages === 1 ? 'page' : 'pages'} checked again${r.hidden ? ` (${r.hidden} you cannot open)` : ''}.` : 'No page here relied on the older version.'}</Text>
                  {r.shown.map((p) => <Inline key={p.pageId} space="space.100"><PageLink id={p.pageId} title={p.title} />{p.result ? <Text>{p.result}</Text> : null}</Inline>)}
                </Stack>
              ))
              : <Text>None yet. When a label your pages use gets a new version, the date, the label and the pages checked again appear here.</Text>}
            <Heading as="h2">Label changes behind out-of-date numbers</Heading>
            {(data.changes ?? []).length ? data.changes.map((c) => <Text key={`${c.product}-${c.version}-${c.from}`}>{c.text}</Text>) : <Text>No page you can open still gives a number an older label version gave.</Text>}
            <Heading as="h2">Label watch</Heading>
            <Text>A page that was right when it was written turns wrong when the FDA label changes, and nothing on the page changes with it: not its edit date, not its Verified tick. Each day Perse reads new versions of the labels your pages use and checks those pages again.</Text>
            {(data.watch?.changed ?? []).map((c) => <Text key={c.setId}>{c.title}: version {c.from} → {c.to}, {c.pages} pages re-checked.</Text>)}
            <LabelsRead labels={data.labels} />
          </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.200">
          <Stack space="space.200">
            <CheckText />
            {data.numbers === 0 ? null : <Sample onCreated={sampleMade} />}
            <MoreTools />
          </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.200">
          <Stack space="space.200">
            <Products count={data.productCount} />
            <TellOwners />
            <LookUp />
            <GenericNames />
          </Stack>
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
