import { Fragment } from 'react';
import type { FuriganaSegment } from '../types';

interface Props {
  segments: FuriganaSegment[];
}

/** Render a sentence with furigana ruby and the target word highlighted. */
export default function SentenceText({ segments }: Props) {
  return (
    <>
      {segments.map((segment, index) => {
        const content =
          segment.reading && segment.reading !== segment.text ? (
            <ruby>
              {segment.text}
              <rt>{segment.reading}</rt>
            </ruby>
          ) : (
            segment.text
          );
        return (
          <Fragment key={index}>
            {segment.target ? <mark className="kl-target">{content}</mark> : content}
          </Fragment>
        );
      })}
    </>
  );
}
