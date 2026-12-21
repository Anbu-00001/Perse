import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, DatePicker, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Strong, Text, Textfield, User } from '@forge/react';
import { invoke, rovo } from '@forge/bridge';
import { emptyNote, hiddenNote, notShownLine, seenNote, orderCards, rightLine, summaryLine, badge, splitUnnamed, unnamedLine, progressLine, headline, reasonOf, productChoices, productName } from './summary.js';
import { headingFits } from './fit.js';
import { LEAVES } from './leaves.js';
import { groupRepeats } from './group.js';
import { shouldPoll } from './poll.js';
import { inPlaces, staleNote, startLine } from './rows.js';
import { askFor, FIX_PAGE } from './agent.js';
import { showDays } from '../resolver/durations.js';
import { asker } from './ask.js';

// Every call goes through this: a failed one says so instead of leaving a spinner (review 30).
const ask = asker(invoke);

// Shown only where Rovo is turned on (rovo.isEnabled).
function AskAgent({ findings }) {
  const request = askFor(findings);
  return <Button onClick={() => rovo.open(request).catch(() => {})}>{request === FIX_PAGE ? 'Ask the Perse agent in Rovo to fix it' : 'Ask the Perse agent in Rovo'}</Button>;
}

const STRIP = { right: 'success', changed: 'removed', before: 'default' };
const FLAGGED = ['stale', 'not_in_label', 'right_for_another_line', 'warmer_than_label'];
const EFFECT = { stricter_than_label: 'Stricter than the label: good medicine is thrown away.', looser_than_label: 'Looser than the label: medicine may be used after it should be thrown away.' };

function Finding({ f, send, busy, ids = [f.id] }) {
  const n = ids.length;
  const [mode, setMode] = useState(null); // 'dismiss' | 'right' | 'wrong' | 'fix'
  const [words, setWords] = useState('');
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [changed, setChanged] = useState(null);
  const submit = async (name, payload) => { const r = await send(name, payload); if (r?.error) setErr(r.error); else { if (name === 'fixNumber' || name === 'fixNumbers') setChanged(r); setMode(null); setWords(''); setErr(''); } };
  const fixed = changed ?? f.fixed;
  const choices = fixed || f.resolved ? [] : productChoices(f);
  // One line first (review, F4a): the state, the number and what the
  // label says. The evidence is one click away, under "Why".
  return (
    <Box padding="space.100" xcss={{ borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid', borderRadius: 'border.radius' }}>
      <Stack space="space.050">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance={badge(f).appearance}>{badge(f).label}</Lozenge>
          <Text>{productName(f)}{n > 1 ? ` · ${n} places` : ''}</Text>
        </Inline>
        {/* In its own Text so a long headline wraps; as a bare Inline item it ran past the panel's edge (screenshot 2026-12-10). */}
        <Text><Strong>{headline(f)}</Strong></Text>
        {f.resolved ? (
          <Inline space="space.050" alignBlock="center" shouldWrap>
            <Text><Strong>Checked by a person: {f.resolved.outcome}</Strong>{f.resolved.note ? ` (“${f.resolved.note}”)` : ''}, {f.resolved.at?.slice(0, 10)}, by</Text>
            {f.resolved.by ? <User accountId={f.resolved.by} /> : null}
          </Inline>
        ) : null}
        {fixed ? <Text><Strong>Changed “{fixed.from}” to {fixed.to} on the page{fixed.changed > 1 ? ` in ${fixed.changed}${fixed.of > fixed.changed ? ` of ${fixed.of}` : ''} places` : ''}.</Strong>{fixed.of > fixed.changed ? ` ${fixed.of - fixed.changed} are left: when the check is done, use the same button again.` : ''} Perse is checking the page again; this card updates when that check is done. The line under the page title updates when you reload the page.</Text> : null}
        {choices.length && !mode ? (
          <Stack space="space.050">
            <Text>{f.kinds ? `Which ${f.product?.name ?? 'one'} does this page mean? Perse already knows what the label says for each.` : 'Which product does this page mean? Perse already knows what each label says.'}</Text>
            <Inline space="space.100" shouldWrap>
              {choices.map((c) => <Button key={c.name} appearance="subtle" isDisabled={busy} onClick={() => submit('resolveManual', { findingId: f.id, product: c.name })}>{c.text}</Button>)}
            </Inline>
          </Stack>
        ) : null}
        {fixed ? null : mode === 'fix' ? (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Text>Change “{f.raw}” to {showDays(f.labelDays)} {n > 1 ? `${inPlaces(n)} ` : ''}on this page, as you?{f.excerpt && !f.slim ? ` The line now: “${f.excerpt}”` : ''} The page history keeps the old version.{f.citedSaid ? ` The page also says it follows the ${f.citedSaid} label; this does not change that line, so update it by hand.` : ''}</Text>
            <Button appearance="primary" isDisabled={busy} onClick={() => (n > 1 ? submit('fixNumbers', { findingIds: ids }) : submit('fixNumber', { findingId: f.id }))}>{n > 1 ? 'Change all' : 'Change it'}</Button>
            <Button appearance="subtle" onClick={() => { setMode(null); setErr(''); }}>Cancel</Button>
          </Inline>
        ) : mode ? (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Textfield name="words" placeholder={mode === 'dismiss' ? 'Why is this not a drug number?' : 'Note (what you checked)'} value={words} onChange={(e) => setWords(e.target.value)} />
            <Button isDisabled={busy} onClick={() => (mode === 'dismiss' ? submit('dismiss', { findingId: f.id, reason: words }) : submit('resolveManual', { findingId: f.id, outcome: mode, note: words }))}>Save</Button>
            <Button appearance="subtle" onClick={() => { setMode(null); setErr(''); }}>Cancel</Button>
          </Inline>
        ) : (
          <Inline space="space.100" shouldWrap>
            {['stale', 'not_in_label', 'right_for_another_line'].includes(f.verdict) && f.direction && f.labelDays && !f.fixBlocked ? <Button isDisabled={busy} onClick={() => setMode('fix')}>Use the label's {showDays(f.labelDays)}{n > 1 ? ` ${inPlaces(n)}` : ''}</Button> : null}
            <Button appearance="subtle" onClick={() => setOpen(!open)}>{open ? 'Hide why' : 'Why'}</Button>
            {f.verdict === 'needs_manual_verification' && !f.resolved ? <Button appearance="subtle" isDisabled={busy} onClick={() => setMode('right')}>Checked: right</Button> : null}
            {f.verdict === 'needs_manual_verification' && !f.resolved ? <Button appearance="subtle" isDisabled={busy} onClick={() => setMode('wrong')}>Checked: wrong</Button> : null}
            {f.resolved ? <Button appearance="subtle" isDisabled={busy} onClick={() => submit('resolveManual', { findingId: f.id, undo: true })}>Undo check</Button> : null}
            {f.verdict === 'dismissed'
              ? <Button appearance="subtle" isDisabled={busy} onClick={() => submit('dismiss', { findingId: f.id, undo: true })}>Undo</Button>
              : more ? <Button appearance="subtle" isDisabled={busy} onClick={() => setMode('dismiss')}>Not a drug number</Button>
                : <Button appearance="subtle" onClick={() => setMore(true)}>More</Button>}
          </Inline>
        )}
        {err ? <Text>{err}</Text> : null}
        {f.fixBlocked && !mode ? <Text>{f.fixBlocked}</Text> : null}
        {open ? (
          <Stack space="space.050">
            <Text><Strong>Why:</Strong> {reasonOf(f)}.</Text>
            <Text>On the page: “{f.excerpt}”</Text>
            {/* Evidence first (plan 2026-12-14 item 4): when the version that changed the number is known,
                the two label sentences replace the message, which repeats the headline. */}
            {f.since && !f.slim ? (
              <Stack space="space.050">
                <Text><Strong>Label version {f.since.lastRight.version} ({f.since.lastRight.date}), when the page was right:</Strong> “{f.since.lastRight.quote ?? 'the same number'}”</Text>
                <Text><Strong>Label version {f.since.firstWrong.version} ({f.since.firstWrong.date}), changed:</Strong> “{f.since.firstWrong.quote ?? 'no longer gives a number for this form'}”</Text>
                {f.since.unreadAfter ? <Text>{f.since.unreadAfter} later label versions were not read; the number was wrong in every later version that was.</Text> : null}
                {staleNote(f) ? <Text>{staleNote(f)}</Text> : null}
              </Stack>
            ) : <Text>{f.message}</Text>}
            {f.dismissedBy ? <Inline space="space.050" alignBlock="center" shouldWrap><Text>Marked by</Text><User accountId={f.dismissedBy} /></Inline> : null}
            {f.direction ? <Text><Strong>{f.verdict === 'warmer_than_label' || f.temperature ? 'Warmer than the label: medicine may be kept too warm.' : EFFECT[f.direction]}</Strong></Text> : null}
            {f.strip ? (
              <Inline space="space.050" alignBlock="center" shouldWrap>
                <Text>Label versions read:</Text>
                {f.strip.map((v, i) => (
                  <Lozenge key={v.version} appearance={STRIP[v.mark]}>{`v${v.version}${i === f.strip.length - 1 ? ' today' : ''}`}</Lozenge>
                ))}
                <Text>(green: gave {f.raw}; red: changed)</Text>
              </Inline>
            ) : null}
            {f.written ? <Text><Strong>When written:</Strong> {f.written.message}</Text> : null}
            {f.slim ? (
              <Text>This page has too many findings to keep every label sentence; this row keeps its versions{f.since ? ` (${f.since.lastRight.version} right, ${f.since.firstWrong.version} changed)` : ''} and verdict only.</Text>
            ) : f.since ? null : (f.quotes ?? []).slice(0, 2).map((q, k) => <Text key={k}>Label: “{q}”</Text>)}
          </Stack>
        ) : null}
      </Stack>
    </Box>
  );
}

const THEN = { right: { label: 'Right then', appearance: 'success' }, wrong: { label: 'Wrong then', appearance: 'removed' }, manual: { label: 'Needs Manual Verification', appearance: 'inprogress' } };

function AsOf() {
  const [date, setDate] = useState('');
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { setOut(await ask('asOf', { date })); } finally { setBusy(false); } };
  return (
    <Stack space="space.100">
      <Heading as="h4">Was this page right on a past date?</Heading>
      <Text>Reads the page as it stood on that date, and each label as it stood on that date.</Text>
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <DatePicker value={date} onChange={setDate} placeholder="Pick a date" />
        <Button isDisabled={!date || busy} onClick={run}>Check that date</Button>
      </Inline>
      {busy ? <Spinner label="Reading old versions" /> : null}
      {out?.error ? <SectionMessage appearance="warning"><Text>{out.error}</Text></SectionMessage> : null}
      {out?.note ? <Text>{out.note}</Text> : null}
      {out?.pageVersion ? <Text>Page version {out.pageVersion} ({out.pageVersionAt?.slice(0, 10)}): {out.findings.length} numbers.</Text> : null}
      {(out?.findings ?? []).map((f, i) => (
        <Stack key={i} space="space.025">
          <Inline space="space.100" alignBlock="center" shouldWrap><Lozenge appearance={THEN[f.verdict]?.appearance ?? 'default'}>{THEN[f.verdict]?.label ?? f.verdict}</Lozenge><Strong>{f.raw}</Strong><Text>{f.product ?? 'product not identified'}</Text></Inline>
          <Text>{f.message}</Text>
          {f.quote ? <Text>Label then: “{f.quote}”</Text> : null}
        </Stack>
      ))}
    </Stack>
  );
}

const WAIT_TRIES = 45;

function App() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState('');
  const [showUnnamed, setShowUnnamed] = useState(false);
  const [showRight, setShowRight] = useState(false);
  const [showFixes, setShowFixes] = useState(false);
  const [tools, setTools] = useState(false);
  // A failed read keeps what the popup shows and says so; on a first load there is only the way out.
  const [failed, setFailed] = useState('');
  const load = async () => { const d = await ask('getPage'); setFailed(d?.error ?? ''); setData((was) => (d?.error && was && !was.error ? was : d)); };
  useEffect(() => { load(); }, []);
  // Whether Rovo is on is known before the popup is drawn, so the button does
  // not appear late and push the cards down (live run 2026-12-05: a misclick).
  const [rovoOn, setOn] = useState(null);
  useEffect(() => {
    rovo.isEnabled().then((x) => setOn(x === true)).catch(() => setOn(false));
    const t = setTimeout(() => setOn((v) => v ?? false), 3000);
    return () => clearTimeout(t);
  }, []);
  // First view, and after a fix: the check runs in the background; look again every 4 s, for up to three
  // minutes (the first check on a new site reads each label's history: 72 s on 2026-12-01).
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!shouldPoll(data) || tries >= WAIT_TRIES) return undefined;
    const t = setTimeout(() => { setTries((n) => n + 1); load(); }, 4000);
    return () => clearTimeout(t);
  }, [data, tries]);
  if (!data || rovoOn === null) return <Spinner label="Loading Perse" />;
  if (data.error) return <SectionMessage appearance="warning"><Stack space="space.050"><Text>{data.error}</Text><Inline shouldWrap><Button onClick={() => { setData(null); load(); }}>Try again</Button></Inline></Stack></SectionMessage>;
  const rec = data.record;
  const send = async (name, payload) => {
    setBusy(true);
    try { const r = await ask(name, payload); setTries(0); await load(); if (r?.error && name === 'checkNow') setFailed(r.error); return r; } finally { setBusy(false); }
  };
  return (
    <Stack space="space.150">
      {/* One headline: the summary once a check exists, else the byline title. */}
      {(() => { const line = rec ? summaryLine(rec) : data.title; return headingFits(line) ? <Heading as="h3">{line}</Heading> : <Text><Strong>{line}</Strong></Text>; })()}
      {!rec ? (
        <Stack space="space.050">
          {tries >= WAIT_TRIES ? null : <Spinner label="Checking this page against the FDA labels" />}
          <Text>{progressLine(data.progress)}</Text>
          {tries >= WAIT_TRIES ? (
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Text>Still working after three minutes: DailyMed may be slow today. The result appears here when it is done.</Text>
              <Button onClick={() => { setTries(0); load(); }}>Refresh</Button>
            </Inline>
          ) : <Text>This usually takes seconds, and longer when a label must first be read from DailyMed. {LEAVES}</Text>}
        </Stack>
      ) : (
        <>
          {data.rechecking ? <Text>This page was checked by an older version of Perse. It is being checked again; the result appears here when it is done.</Text> : null}
          {startLine(rec.findings) ? <Text>{startLine(rec.findings)}</Text> : null}
          {rovoOn ? <AskAgent findings={rec.findings} /> : null}
          <Text>Checked {new Date(rec.checkedAt).toLocaleString()} against the FDA labels on DailyMed. Every verdict quotes the label line it relies on.</Text>
          {data.fresh ? <Text>{data.fresh}</Text> : null}
          {data.reopened ? <Text>{data.reopened}</Text> : null}
          {rec.findings.length === 0 ? <Text>{emptyNote(rec.unread, 'this page', rec.hidden)}</Text> : (rec.unread ?? []).length ? <Text>{seenNote(rec.unread)}</Text> : null}
          {rec.findings.length && hiddenNote(rec.hidden) ? <Text>{hiddenNote(rec.hidden)}</Text> : null}
          {(() => {
            const { cards, unnamed } = splitUnnamed(rec.findings);
            return (
              <>
                {groupRepeats(orderCards(cards).problems).map(({ f, ids }) => <Finding key={f.id} f={f} ids={ids} busy={busy} send={send} />)}
                {orderCards(cards).right.length ? (
                  <Stack space="space.050">
                    <Inline space="space.100" alignBlock="center" shouldWrap>
                      <Text>{rightLine(orderCards(cards).right.length)}</Text>
                      <Button appearance="subtle" onClick={() => setShowRight(!showRight)}>{showRight ? 'Hide them' : 'Show them'}</Button>
                    </Inline>
                    {showRight ? orderCards(cards).right.map((f) => <Finding key={f.id} f={f} busy={busy} send={send} />) : null}
                  </Stack>
                ) : null}
                {unnamed.length ? (
                  <Stack space="space.050">
                    <Inline space="space.100" alignBlock="center" shouldWrap>
                      <Text>{unnamedLine(unnamed.length, unnamed)}</Text>
                      <Button appearance="subtle" onClick={() => setShowUnnamed(!showUnnamed)}>{showUnnamed ? 'Hide them' : 'Show them'}</Button>
                    </Inline>
                    {showUnnamed ? unnamed.map((f) => <Finding key={f.id} f={f} busy={busy} send={send} />) : null}
                  </Stack>
                ) : null}
              </>
            );
          })()}
          {rec.notShown ? <Text>{notShownLine(rec)}</Text> : null}
          {(rec.fixes ?? []).length ? (
            <Stack space="space.050">
              <Text><Strong>Numbers changed to the label's</Strong> (each is a page version with the label version in its note):</Text>
              {rec.fixes.slice(showFixes ? 0 : -5).reverse().map((x, i) => (
                <Inline key={i} space="space.050" alignBlock="center" shouldWrap>
                  <Text>{x.at?.slice(0, 10)}: {x.product ?? ''} {x.from} → {x.to}{x.labelVersion != null ? `, label version ${x.labelVersion}` : ''}, by</Text>
                  {x.by ? <User accountId={x.by} /> : <Text>someone</Text>}
                </Inline>
              ))}
              {rec.fixes.length > 5 ? <Inline shouldWrap><Button appearance="subtle" onClick={() => setShowFixes(!showFixes)}>{showFixes ? 'Show the last 5' : `Show all ${rec.fixes.length}`}</Button></Inline> : null}
            </Stack>
          ) : null}
        </>
      )}
      <Inline space="space.100" shouldWrap>
        <Button isDisabled={busy} onClick={() => send('checkNow')}>Check again</Button>
        <Button appearance="subtle" onClick={() => setTools(!tools)}>{tools ? 'Fewer tools' : 'More tools'}</Button>
        {tools && rec?.findings?.some((f) => FLAGGED.includes(f.verdict)) ? (
          <Button isDisabled={busy || posted} onClick={async () => { setBusy(true); try { const r = await ask('postComment'); setPosted(r.ok ? 'Comment posted: the page\'s watchers are notified.' : r.error); } finally { setBusy(false); } }}>Tell this page's watchers</Button>
        ) : null}
      </Inline>
      {failed ? <Text>{failed}</Text> : null}
      {posted ? <Text>{posted}</Text> : null}
      {tools ? <AsOf /> : null}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
