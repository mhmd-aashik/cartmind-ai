import type { ReactNode } from 'react';

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];

    if (token.startsWith('**')) {
      nodes.push(
        <strong
          key={`${keyPrefix}-bold-${index}`}
          className="font-semibold text-neutral-950"
        >
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      nodes.push(
        <code
          key={`${keyPrefix}-code-${index}`}
          className="rounded bg-neutral-100 px-1.5 py-0.5 text-[0.85em] text-neutral-800"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }

    lastIndex = match.index + token.length;
    index += 1;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string | undefined): boolean {
  if (!line) {
    return false;
  }

  return /^\|?[\s:-]+\|[\s|:-]*$/.test(line.trim());
}

function isBlockStart(line: string): boolean {
  const trimmed = line.trim();

  return (
    /^#{1,3}\s+/.test(trimmed) ||
    /^[-*]\s+/.test(trimmed) ||
    /^\d+[.)]\s+/.test(trimmed) ||
    trimmed.startsWith('|')
  );
}

export function Markdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let lineIndex = 0;

  while (lineIndex < lines.length) {
    const line = lines[lineIndex];

    if (!line.trim()) {
      lineIndex += 1;
      continue;
    }

    if (
      line.trim().startsWith('|') &&
      isTableSeparator(lines[lineIndex + 1])
    ) {
      const header = splitTableRow(line);
      lineIndex += 2;
      const rows: string[][] = [];

      while (
        lineIndex < lines.length &&
        lines[lineIndex].trim().startsWith('|')
      ) {
        rows.push(splitTableRow(lines[lineIndex]));
        lineIndex += 1;
      }

      blocks.push(
        <div
          key={`table-${lineIndex}`}
          className="my-3 overflow-x-auto rounded-xl border border-neutral-200"
        >
          <table className="w-full min-w-[420px] border-collapse text-left text-sm">
            <thead className="bg-neutral-50 text-xs text-neutral-500">
              <tr>
                {header.map((cell, cellIndex) => (
                  <th
                    key={cellIndex}
                    className="px-3 py-2 font-medium whitespace-nowrap"
                  >
                    {renderInline(cell, `th-${cellIndex}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="border-t border-neutral-100 align-top"
                >
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className="px-3 py-2 text-neutral-700"
                    >
                      {renderInline(cell, `td-${rowIndex}-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      const className =
        level === 1
          ? 'mt-4 mb-2 text-lg font-semibold text-neutral-950 first:mt-0'
          : level === 2
            ? 'mt-4 mb-1.5 text-base font-semibold text-neutral-950 first:mt-0'
            : 'mt-3 mb-1 text-sm font-semibold text-neutral-950 first:mt-0';

      blocks.push(
        <p key={`heading-${lineIndex}`} className={className}>
          {renderInline(text, `heading-${lineIndex}`)}
        </p>,
      );
      lineIndex += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line.trim())) {
      const items: string[] = [];

      while (
        lineIndex < lines.length &&
        /^[-*]\s+/.test(lines[lineIndex].trim())
      ) {
        items.push(lines[lineIndex].trim().replace(/^[-*]\s+/, ''));
        lineIndex += 1;
      }

      blocks.push(
        <ul
          key={`ul-${lineIndex}`}
          className="my-2 list-disc space-y-1 pl-5"
        >
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, `ul-${lineIndex}-${itemIndex}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(line.trim())) {
      const items: string[] = [];

      while (
        lineIndex < lines.length &&
        /^\d+[.)]\s+/.test(lines[lineIndex].trim())
      ) {
        items.push(lines[lineIndex].trim().replace(/^\d+[.)]\s+/, ''));
        lineIndex += 1;
      }

      blocks.push(
        <ol
          key={`ol-${lineIndex}`}
          className="my-2 list-decimal space-y-1 pl-5"
        >
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, `ol-${lineIndex}-${itemIndex}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const paragraph: string[] = [];

    while (
      lineIndex < lines.length &&
      lines[lineIndex].trim() &&
      !isBlockStart(lines[lineIndex])
    ) {
      paragraph.push(lines[lineIndex].trim());
      lineIndex += 1;
    }

    if (paragraph.length > 0) {
      blocks.push(
        <p key={`p-${lineIndex}`} className="my-2 first:mt-0 last:mb-0">
          {renderInline(paragraph.join(' '), `p-${lineIndex}`)}
        </p>,
      );
    } else {
      lineIndex += 1;
    }
  }

  return <div className="text-[15px] leading-7 text-neutral-700">{blocks}</div>;
}
