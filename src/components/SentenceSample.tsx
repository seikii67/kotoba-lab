import { useEffect, useMemo, useState } from 'react';
import type { AnkiCardInfo, FieldMapping, StudyCard } from '../types';
import { cardToSentenceStudyCard } from '../lib/mapping';
import { enrichSentenceCard } from '../lib/sentence';
import SentenceText from './SentenceText';

interface Props {
  card: AnkiCardInfo;
  mapping: FieldMapping;
}

type State =
  | { status: 'empty' }
  | { status: 'loading' }
  | { status: 'ready'; card: StudyCard }
  | { status: 'unavailable' };

/** One sentence-mode field-mapping preview; derives furigana when the deck has none. */
export default function SentenceSample({ card, mapping }: Props) {
  const base = useMemo(() => cardToSentenceStudyCard(card, mapping), [card, mapping]);
  const [state, setState] = useState<State>(() => {
    if (!base) return { status: 'empty' };
    return base.sentence?.reading ? { status: 'ready', card: base } : { status: 'loading' };
  });

  useEffect(() => {
    let cancelled = false;
    if (!base) {
      setState({ status: 'empty' });
      return;
    }
    if (base.sentence?.reading) {
      setState({ status: 'ready', card: base });
      return;
    }
    setState({ status: 'loading' });
    void enrichSentenceCard(base).then((ready) => {
      if (cancelled) return;
      setState(ready ? { status: 'ready', card: ready } : { status: 'unavailable' });
    });
    return () => {
      cancelled = true;
    };
  }, [base]);

  if (state.status === 'empty') {
    return <p className="text-xs text-[var(--warn)]">Skipped: pick a sentence field that holds Japanese text.</p>;
  }
  if (state.status === 'loading') {
    return <p className="text-xs text-[var(--faint)]">Deriving furigana automatically…</p>;
  }
  if (state.status === 'unavailable') {
    return <p className="text-xs text-[var(--warn)]">Furigana could not be derived for this sentence.</p>;
  }

  const ready = state.card;
  return (
    <div className="space-y-0.5">
      <div className="flex flex-wrap items-baseline gap-x-2">
        {ready.target && (
          <span className="text-xs text-[var(--faint)]">
            Target <span className="font-jp text-[var(--muted)]">{ready.target}</span>
          </span>
        )}
        <span className="kl-sentence font-jp text-base font-semibold sm:text-lg">
          <SentenceText segments={ready.sentence!.segments} />
        </span>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
        <span className="font-jp-sans font-semibold text-[var(--good)]">{ready.sentence?.reading}</span>
        {ready.meaning && <span className="min-w-0 text-[var(--muted)]">{ready.meaning}</span>}
      </div>
    </div>
  );
}
