import { defineMdastPlugin } from 'satteri';
import type { PhrasingContent } from 'mdast';

/** The callout kinds, as on GitHub, and the title each one gets. Here and not in
    src/content/pages/, because the config that loads this cannot read a collection. */
const CALLOUT_TITLES: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
};

/** The marker that opens the quote: `[!NOTE]`, or `[!NOTE]-` / `[!NOTE]+` to fold. */
const MARKER = /^\[!(\w+)\]([-+]?)(?![^ \t\r\n])[ \t]*/;

/** Splits a paragraph's inline nodes at its first line break, soft or hard. */
function splitFirstLine(nodes: readonly PhrasingContent[]) {
  const firstLine: PhrasingContent[] = [];
  for (const [index, node] of nodes.entries()) {
    const following = nodes.slice(index + 1);
    if (node.type === 'break') return { firstLine, remainder: following };
    const lineEnd = node.type === 'text' ? /\r?\n/.exec(node.value) : null;
    if (node.type !== 'text' || !lineEnd) {
      firstLine.push(node);
      continue;
    }
    const before = node.value.slice(0, lineEnd.index);
    const after = node.value.slice(lineEnd.index + lineEnd[0].length);
    if (before) firstLine.push({ type: 'text', value: before });
    const remainder: PhrasingContent[] = after ? [{ type: 'text', value: after }] : [];
    return { firstLine, remainder: [...remainder, ...following] };
  }
  return { firstLine, remainder: [] };
}

/** Turns a `> [!NOTE] Optional title` quote into a titled box, or a `<details>`
    one when folded; Prose.astro styles it. Any other quote stays a quote. */
export const callouts = defineMdastPlugin({
  name: 'callouts',
  blockquote(quote, context) {
    const [paragraph] = quote.children;
    if (paragraph?.type !== 'paragraph') return;
    const [firstText, ...otherNodes] = paragraph.children;
    if (firstText?.type !== 'text') return;

    const marker = MARKER.exec(firstText.value);
    const kind = marker?.[1].toLowerCase();
    if (!marker || !kind || !Object.hasOwn(CALLOUT_TITLES, kind)) return;
    const fold = marker[2];

    const afterMarker = firstText.value.slice(marker[0].length);
    const { firstLine, remainder } = splitFirstLine([
      ...(afterMarker ? [{ type: 'text' as const, value: afterMarker }] : []),
      ...otherNodes,
    ]);

    if (remainder.length) context.setField(paragraph, 'children', remainder);
    else context.removeNode(paragraph);

    context.prependChild(quote, {
      type: 'paragraph',
      data: {
        ...(fold && { hName: 'summary' }),
        hProperties: { className: ['callout-title'] },
      },
      children: firstLine.length ? firstLine : [{ type: 'text', value: CALLOUT_TITLES[kind] }],
    });
    context.setField(quote, 'data', {
      hName: fold ? 'details' : 'div',
      hProperties: {
        className: ['callout', `callout-${kind}`],
        ...(fold ? { open: fold === '+' } : { role: 'note' }),
      },
    });
  },
});
