import { defineMdastPlugin } from 'satteri';

/** The callout kinds, as on GitHub, and the title each one gets. Here and not in
    src/content/pages/, because the config that loads this cannot read a collection. */
const CALLOUT_TITLES: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
};

/** The marker, alone on the quote's first line: `> [!NOTE]`. */
const MARKER = /^\[!(\w+)\][ \t]*(?:\r?\n|$)/;

/** Turns a `> [!NOTE]` quote into a titled box; Prose.astro styles it. A quote
    with any other first line, or an unknown kind, stays a quote. */
export const callouts = defineMdastPlugin({
  name: 'callouts',
  blockquote(quote, context) {
    const [paragraph] = quote.children;
    if (paragraph?.type !== 'paragraph') return;
    const [firstText] = paragraph.children;
    if (firstText?.type !== 'text') return;

    const marker = MARKER.exec(firstText.value);
    const kind = marker?.[1].toLowerCase();
    if (!marker || !kind || !Object.hasOwn(CALLOUT_TITLES, kind)) return;
    // `> [!NOTE] **bold**` ends its text node early without ending the line.
    const rest = firstText.value.slice(marker[0].length);
    if (!marker[0].endsWith('\n') && paragraph.children.length > 1) return;

    if (rest || paragraph.children.length > 1) context.setField(firstText, 'value', rest);
    else context.removeNode(paragraph);

    context.prependChild(quote, {
      type: 'paragraph',
      data: { hProperties: { className: ['callout-title'] } },
      children: [{ type: 'text', value: CALLOUT_TITLES[kind] }],
    });
    context.setField(quote, 'data', {
      hName: 'div',
      hProperties: { className: ['callout', `callout-${kind}`], role: 'note' },
    });
  },
});
