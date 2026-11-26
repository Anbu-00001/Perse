import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Strong, Text } from '@forge/react';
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
        {f.direction ? <Text><Strong>{EFFECT[f.direction]}</Strong></Text> : null}
        {(f.quotes ?? []).slice(0, 2).map((q, i) => <Text key={i}>Label: “{q}”</Text>)}
        <Inline space="space.100">
          {f.verdict === 'dismissed'
            ? <Button appearance="subtle" isDisabled={busy} onClick={() => onDismiss(f.id, true)}>Undo</Button>
            : <Button appearance="subtle" isDisabled={busy} onClick={() => onDismiss(f.id, false)}>Not a drug number</Button>}
        </Inline>
      </Stack>
    </Box>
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
        </>
      )}
      <Inline space="space.100">
        <Button isDisabled={busy} onClick={() => act(() => invoke('checkNow'))}>Check again</Button>
      </Inline>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
