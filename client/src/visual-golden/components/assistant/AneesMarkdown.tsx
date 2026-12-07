import { Fragment, type ReactNode } from "react";

/**
 * A tiny, safe Markdown renderer for Anees' replies.
 *
 * The model answers with light Markdown (`**bold**`, numbered/bulleted lists,
 * inline `code`, blockquotes, bare emphasis). Rendering it as plain text would
 * show the raw markers, so we turn a small, well-defined subset into React
 * elements — never `dangerouslySetInnerHTML`, never raw HTML, and links are
 * limited to http/https. Anything unrecognised is shown verbatim.
 */

const INLINE_SOURCE =
  "(\\*\\*[^*\\n]+\\*\\*|`[^`\\n]+`|\\*[^*\\n]+\\*|\\[[^\\]\\n]+\\]\\(https?:\\/\\/[^)\\s]+\\))";

function renderInline(text: string, keyBase: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = new RegExp(INLINE_SOURCE, "g");
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = re.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyBase}-${index++}`;

    if (token.startsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("[")) {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      nodes.push(
        link ? (
          <a key={key} href={link[2]} target="_blank" rel="noopener noreferrer">
            {link[1]}
          </a>
        ) : (
          token
        ),
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    last = match.index + token.length;
  }

  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function AneesMarkdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flush = (key: number) => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={`${key}-li-${i}`}>{renderInline(item, `${key}-${i}`)}</li>);
    blocks.push(list.ordered ? <ol key={`ol-${key}`}>{items}</ol> : <ul key={`ul-${key}`}>{items}</ul>);
    list = null;
  };

  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) {
      flush(index);
      return;
    }

    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (heading) {
      flush(index);
      blocks.push(
        <p key={`h-${index}`}>
          <strong>{renderInline(heading[1], `h-${index}`)}</strong>
        </p>,
      );
      return;
    }

    const quote = /^\s*>\s?(.*)$/.exec(line);
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);

    if (ordered) {
      if (!list || !list.ordered) {
        flush(index);
        list = { ordered: true, items: [] };
      }
      list.items.push(ordered[1]);
      return;
    }
    if (bullet) {
      if (!list || list.ordered) {
        flush(index);
        list = { ordered: false, items: [] };
      }
      list.items.push(bullet[1]);
      return;
    }

    flush(index);
    if (quote) {
      blocks.push(
        <blockquote key={`q-${index}`}>{renderInline(quote[1], `q-${index}`)}</blockquote>,
      );
      return;
    }
    blocks.push(<p key={`p-${index}`}>{renderInline(line, `p-${index}`)}</p>);
  });

  flush(lines.length);

  return <Fragment>{blocks}</Fragment>;
}
