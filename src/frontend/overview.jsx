import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, DynamicTable, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Strong, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

const VERDICT_LABEL = {
  stale: 'Out of date',
  not_in_label: 'Not in label',
  right_for_another_line: 'Right for another form',
  warmer_than_label: 'Too warm for the label',
  needs_manual_verification: 'Needs Manual Verification',
};
const EFFECT = { stricter_than_label: 'Waste', looser_than_label: 'Patient risk' };

const rowsOf = (list) => list.map((f, i) => ({
  key: `${f.pageId}-${f.id}-${i}`,
  cells: [
    { key: 'page', content: f.pageTitle },
    { key: 'product', content: f.product?.name ?? '—' },
    { key: 'number', content: f.raw },
    { key: 'verdict', content: <Lozenge appearance={f.verdict === 'needs_manual_verification' ? 'inprogress' : 'removed'}>{VERDICT_LABEL[f.verdict] ?? f.verdict}</Lozenge> },
    { key: 'effect', content: EFFECT[f.direction] ?? '—' },
    { key: 'why', content: f.message },
  ],
}));
const head = { cells: ['Page', 'Product', 'Number', 'Verdict', 'Effect', 'Why'].map((c) => ({ key: c.toLowerCase(), content: c })) };

function App() {
  const [data, setData] = useState(null);
  const [note, setNote] = useState('');
  const load = () => invoke('overview').then(setData);
  useEffect(() => { load(); }, []);
  if (!data) return <Spinner label="Loading" />;
  return (
    <Stack space="space.200">
      <Heading as="h1">Perse</Heading>
      <Text>Storage and handling numbers in this site, checked against the FDA label version they came from.</Text>
      <Inline space="space.300">
        <Text><Strong>{data.pages}</Strong> pages</Text>
        <Text><Strong>{data.numbers}</Strong> numbers</Text>
        <Text><Strong>{data.current}</Strong> current</Text>
        <Text><Strong>{data.open.length}</Strong> out of date ({data.waste} waste, {data.risk} patient risk)</Text>
        <Text><Strong>{data.manual.length}</Strong> need manual verification</Text>
      </Inline>
      <Inline space="space.100">
        <Button onClick={async () => { const r = await invoke('checkSite'); setNote(`Queued ${r.spaces} spaces. Refresh in a minute.`); }}>Check every page</Button>
        <Button onClick={async () => { await invoke('watchNow'); setNote('Label check queued. Refresh in a minute.'); }}>Check labels for changes now</Button>
        <Button appearance="subtle" onClick={load}>Refresh</Button>
      </Inline>
      {note ? <SectionMessage appearance="information"><Text>{note}</Text></SectionMessage> : null}
      <Heading as="h2">Out of date</Heading>
      <DynamicTable head={head} rows={rowsOf(data.open)} emptyView="Nothing out of date." />
      <Heading as="h2">Needs Manual Verification</Heading>
      <DynamicTable head={head} rows={rowsOf(data.manual)} emptyView="Nothing waiting." rowsPerPage={20} />
      <Heading as="h2">Label watch</Heading>
      <Text>{data.watch ? `Last run ${new Date(data.watch.at).toLocaleString()}: ${data.watch.labelsChecked} labels checked, ${data.watch.changed.length} changed.` : 'The daily label watch has not run yet.'}</Text>
      {(data.watch?.changed ?? []).map((c) => <Text key={c.setId}>{c.title}: version {c.from} → {c.to}, {c.pages} pages re-checked.</Text>)}
      <DynamicTable
        head={{ cells: ['Label', 'Version', 'Published'].map((c) => ({ key: c, content: c })) }}
        rows={data.labels.map((l) => ({ key: l.setId, cells: [{ key: 't', content: l.title }, { key: 'v', content: String(l.version ?? '') }, { key: 'p', content: l.publishedDate ?? '—' }] }))}
        emptyView="No labels read yet."
      />
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
