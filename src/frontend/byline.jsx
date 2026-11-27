import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, DatePicker, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Strong, Text, User } from '@forge/react';
import { invoke } from '@forge/bridge';

const LOOK = {
  current: { label: 'Current', appearance: 'success' },
  stale: { label: 'Out of date', appearance: 'removed' },
  not_in_label: { label: 'Not in label', appearance: 'removed' },
  right_for_another_line: { label: 'Right for another form', appearance: 'moved' },
  needs_manual_verification: { label: 'Needs Manual Verification', appearance: 'inprogress' },
  warmer_than_label: { label: 'Too warm for the label', appearance: 'removed' },
  dismissed: { label: 'Not a drug number', appearance: 'default' },
};
const EFFECT = { stricter_than_label: 'Stricter than the label: good medicine is thrown away.', looser_than_label: 'Looser than the label: medicine may be used after it should be thrown away.' };

function Finding({ f, onDismiss, busy }) {
  const look = LOOK[f.verdict] ?? { label: f.verdict, appearance: 'default' };
  return (
    <Box padding="space.100" xcss={{ borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid', borderRadius: 'border.radius' }}>
      <Stack space="space.050">
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={look.appearance}>{look.label}</Lozenge>
          <Strong>{f.raw}</Strong>
          <Text>{f.product?.name ?? 'product not identified'}</Text>
        </Inline>
        <Text>“{f.excerpt}”</Text>
        <Text>{f.message}</Text>
        {f.dismissedBy ? <Inline space="space.050" alignBlock="center"><Text>Marked by</Text><User accountId={f.dismissedBy} /></Inline> : null}
        {f.direction ? <Text><Strong>{EFFECT[f.direction]}</Strong></Text> : null}
        {f.written ? <Text><Strong>When written:</Strong> {f.written.message}</Text> : null}
        {f.since ? (
          <Stack space="space.050">
            <Text><Strong>Label version {f.since.lastRight.version} ({f.since.lastRight.date}), when the page was right:</Strong> “{f.since.lastRight.quote ?? 'the same number'}”</Text>
            <Text><Strong>Label version {f.since.firstWrong.version} ({f.since.firstWrong.date}), changed:</Strong> “{f.since.firstWrong.quote ?? 'no longer gives a number for this form'}”</Text>
            {f.since.unreadAfter ? <Text>{f.since.unreadAfter} later label versions were not read; the number was wrong in every later version that was.</Text> : null}
          </Stack>
        ) : (f.quotes ?? []).slice(0, 2).map((q, i) => <Text key={i}>Label: “{q}”</Text>)}
        <Inline space="space.100">
          {f.verdict === 'dismissed'
            ? <Button appearance="subtle" isDisabled={busy} onClick={() => onDismiss(f.id, true)}>Undo</Button>
            : <Button appearance="subtle" isDisabled={busy} onClick={() => onDismiss(f.id, false)}>Not a drug number</Button>}
        </Inline>
      </Stack>
    </Box>
  );
}

const THEN = { right: { label: 'Right then', appearance: 'success' }, wrong: { label: 'Wrong then', appearance: 'removed' }, manual: { label: 'Check by hand', appearance: 'inprogress' } };

function AsOf() {
  const [date, setDate] = useState('');
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { setOut(await invoke('asOf', { date })); } finally { setBusy(false); } };
  return (
    <Stack space="space.100">
      <Heading as="h4">Was this page right on a past date?</Heading>
      <Text>Reads the page as it stood on that date, and each label as it stood on that date.</Text>
      <Inline space="space.100" alignBlock="center">
        <DatePicker value={date} onChange={setDate} />
        <Button isDisabled={!date || busy} onClick={run}>Check that date</Button>
      </Inline>
      {busy ? <Spinner label="Reading old versions" /> : null}
      {out?.error ? <SectionMessage appearance="warning"><Text>{out.error}</Text></SectionMessage> : null}
      {out?.note ? <Text>{out.note}</Text> : null}
      {out?.pageVersion ? <Text>Page version {out.pageVersion} ({out.pageVersionAt?.slice(0, 10)}): {out.findings.length} numbers.</Text> : null}
      {(out?.findings ?? []).map((f, i) => (
        <Stack key={i} space="space.025">
          <Inline space="space.100" alignBlock="center"><Lozenge appearance={THEN[f.verdict]?.appearance ?? 'default'}>{THEN[f.verdict]?.label ?? f.verdict}</Lozenge><Strong>{f.raw}</Strong><Text>{f.product ?? 'product not identified'}</Text></Inline>
          <Text>{f.message}</Text>
          {f.quote ? <Text>Label then: “{f.quote}”</Text> : null}
        </Stack>
      ))}
    </Stack>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => invoke('getPage').then(setData);
  useEffect(() => { load(); }, []);
  if (!data) return <Spinner label="Loading Perse" />;
  if (data.error) return <SectionMessage appearance="warning"><Text>{data.error}</Text></SectionMessage>;
  const rec = data.record;
  const act = async (fn) => { setBusy(true); try { await fn(); await load(); } finally { setBusy(false); } };
  return (
    <Stack space="space.150">
      <Heading as="h3">{data.title}</Heading>
      {!rec ? <Text>This page is being checked now. Open this again in a few seconds.</Text> : (
        <>
          <Text>Checked {new Date(rec.checkedAt).toLocaleString()} against the FDA labels on DailyMed. Every verdict quotes the label line it relies on.</Text>
          {rec.findings.length === 0 ? <Text>No storage numbers were found on this page.</Text> : null}
          {rec.findings.map((f) => <Finding key={f.id} f={f} busy={busy} onDismiss={(id, undo) => act(() => invoke('dismiss', { findingId: id, undo }))} />)}
          {rec.notShown ? <Text>{rec.notShown} more numbers on this page are current and not listed.</Text> : null}
        </>
      )}
      <Inline space="space.100">
        <Button isDisabled={busy} onClick={() => act(() => invoke('checkNow'))}>Check again</Button>
      </Inline>
      <AsOf />
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
