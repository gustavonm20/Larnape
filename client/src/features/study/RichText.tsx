/**
 * The small markup of lessons and exercises: `code` in backticks and **bold**.
 * It only ever makes React nodes, never HTML, so a text cannot bring a tag or a
 * script with it. Output is inline: it fits inside a paragraph, a label or a title.
 */
import type { ReactNode } from 'react';

// Code comes first, so a ** inside backticks (Python's power) stays as it is.
// The bold is as short as it can be, or **I** and **a** would run into the next mark.
const MARKS = /(`[^`]+`|\*\*(?=\S).+?(?<=\S)\*\*)/s;

function nodesOf(text: string): ReactNode[] {
  // With a capturing group, split puts the marked pieces at the odd places.
  return text.split(MARKS).map((piece, i) => {
    if (i % 2 === 0) return piece;
    if (piece.startsWith('`')) {
      return (
        <code
          key={i}
          className="rounded-[5px] bg-sunken px-1.5 py-0.5 font-mono text-[0.92em] break-words"
        >
          {piece.slice(1, -1)}
        </code>
      );
    }
    return (
      <strong key={i} className="font-bold">
        {nodesOf(piece.slice(2, -2))}
      </strong>
    );
  });
}

export function RichText({ text }: { text: string }) {
  return <>{nodesOf(text)}</>;
}

/** The same text without the marks, for places that only take plain text (a select, a label). */
export function plainText(text: string): string {
  return text
    .split(MARKS)
    .map((piece, i) => {
      if (i % 2 === 0) return piece;
      return piece.startsWith('`') ? piece.slice(1, -1) : plainText(piece.slice(2, -2));
    })
    .join('');
}
