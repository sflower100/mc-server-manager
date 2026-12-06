// Runtime UI translator.
//
// The panel's components are written with plain English strings. Rather than
// wrapping every string in a t() call across ~100 files (which would conflict
// with nearly every upstream change), the UI is translated at the DOM layer:
// a MutationObserver rewrites rendered text nodes and a few user-visible
// attributes through a dictionary (src/i18n/<locale>.ts) right after Vue
// renders them — before the browser paints, so English never flashes.
//
// Only an exact (whitespace-normalised) match or a full-string pattern match
// is replaced, so arbitrary user data is left alone. Subtrees that hold raw
// user content (console output, file editors, code) are skipped entirely, as
// is anything under an element with translate="no".

export interface Dictionary {
  /**
   * English source string → translation. A key of the form `context:Text`
   * applies only under an element with data-i18n-context="context", for
   * words whose meaning depends on where they appear.
   */
  exact: Record<string, string>;
  /**
   * Strings with runtime values. `{}` in the source matches any text; `{0}`,
   * `{1}`… in the translation insert those captures in source order.
   */
  patterns: [source: string, translation: string][];
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'CANVAS', 'SVG']);
const SKIP_SELECTOR =
  '[translate="no"], [contenteditable="true"], .console-output, .q-editor, .q-icon, .material-icons';
const ATTRS = ['placeholder', 'title', 'aria-label'] as const;

interface CompiledPattern {
  re: RegExp;
  translation: string;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createTranslator(dict: Dictionary) {
  const exact = new Map<string, string>(Object.entries(dict.exact));
  const patterns: CompiledPattern[] = dict.patterns.map(([source, translation]) => ({
    re: new RegExp(
      '^' +
        source
          .split('{}')
          .map((part) => escapeRe(part))
          .join('([\\s\\S]*?)') +
        '$',
    ),
    translation,
  }));

  /** Translate one string; returns null when the dictionary has nothing for it. */
  function translate(raw: string, context?: string | null): string | null {
    if (!/[A-Za-z]/.test(raw)) return null;
    const key = raw.replace(/\s+/g, ' ').trim();
    if (!key) return null;
    let out = context ? exact.get(`${context}:${key}`) : undefined;
    if (out === undefined) out = exact.get(key);
    if (out === undefined) {
      for (const p of patterns) {
        const m = p.re.exec(key);
        if (m) {
          out = p.translation.replace(/\{(\d+)\}/g, (_, i: string) => {
            const captured = m[Number(i) + 1] ?? '';
            // A captured fragment may itself be a known UI string or
            // sentence (e.g. a status label or a backend note). It is always
            // shorter than the text it came from, so this recursion ends.
            return captured && captured !== key ? (translate(captured) ?? captured) : captured;
          });
          break;
        }
      }
    }
    if (out === undefined) return null;
    // Keep the surrounding whitespace Vue/HTML rendered around the text.
    const lead = /^\s*/.exec(raw)![0];
    const trail = /\s*$/.exec(raw)![0];
    return lead + out + trail;
  }

  function skipped(el: Element | null): boolean {
    if (!el) return false;
    if (SKIP_TAGS.has(el.tagName.toUpperCase())) return true;
    return el.closest(SKIP_SELECTOR) !== null;
  }

  function contextOf(el: Element | null): string | null {
    return el?.closest('[data-i18n-context]')?.getAttribute('data-i18n-context') ?? null;
  }

  function translateTextNode(node: Text) {
    if (skipped(node.parentElement)) return;
    const value = node.nodeValue;
    if (!value) return;
    const next = translate(value, contextOf(node.parentElement));
    if (next !== null && next !== value) node.nodeValue = next;
  }

  function translateAttrs(el: Element) {
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr);
      if (!value) continue;
      const next = translate(value, contextOf(el));
      if (next !== null && next !== value) el.setAttribute(attr, next);
    }
  }

  function translateTree(root: Node) {
    if (root.nodeType === Node.TEXT_NODE) {
      translateTextNode(root as Text);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const rootEl = root as Element;
    if (skipped(rootEl)) {
      // Inputs/textareas are skipped for their value, but their placeholder
      // still needs translating.
      if (rootEl.tagName === 'INPUT' || rootEl.tagName === 'TEXTAREA') translateAttrs(rootEl);
      return;
    }
    translateAttrs(rootEl);
    const walker = document.createTreeWalker(
      rootEl,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      {
        acceptNode(node) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node as Element;
            if (el.matches(SKIP_SELECTOR) || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') {
              return NodeFilter.FILTER_REJECT;
            }
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      },
    );
    let node = walker.nextNode();
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) translateTextNode(node as Text);
      else translateAttrs(node as Element);
      node = walker.nextNode();
    }
  }

  /** Translate the current document and keep translating whatever renders next. */
  function observe(root: HTMLElement = document.body): MutationObserver {
    translateTree(root);
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') translateTextNode(m.target as Text);
        else if (m.type === 'attributes') translateAttrs(m.target as Element);
        else m.addedNodes.forEach((n) => translateTree(n));
      }
    });
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });
    return observer;
  }

  return { translate, observe };
}
