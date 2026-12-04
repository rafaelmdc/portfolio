/** Every public route, for the sweeps (overflow, visual, reduced motion).
    Slugs are the `default` fixture set's. */
export const ROUTES: [name: string, path: string][] = [
  ['home', '/'],
  ['work', '/portfolio'],
  ['case', '/portfolio/comeni'],
  ['writing', '/blog'],
  ['post', '/blog/why-a-pipeline-should-outlive-the-registry-that-built-it'],
  ['about', '/about'],
  ['uses', '/uses'],
  ['404', '/nope'],
];

/** The same routes in the `edge` set: a 60-character project and post title,
    a 30-character tag, a 40-character tool name. */
export const EDGE_ROUTES: [name: string, path: string][] = [
  ['home', '/'],
  ['work', '/portfolio'],
  ['case', '/portfolio/a-deliberately-long-project-title-that-runs-to-sixty-chars'],
  ['writing', '/blog'],
  ['post', '/blog/pppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp'],
  ['about', '/about'],
  ['uses', '/uses'],
  ['404', '/nope'],
];

/** The page's horizontal overflow, with what sticks out past the right edge
    (for the failure message): elements and runs of text, skipping anything
    inside a horizontal scroller (a chip row on phones scrolls by design). */
export function measureOverflow() {
  const cw = document.documentElement.clientWidth;
  const clipped = (el: Element | null) => {
    for (let n = el?.parentElement; n && n !== document.body; n = n.parentElement) {
      if (getComputedStyle(n).overflowX !== 'visible') return true;
    }
    return false;
  };
  const out: string[] = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n && out.length < 6; n = walk.nextNode()) {
    const el = n instanceof Element ? n : n.parentElement;
    let r: DOMRect;
    if (n instanceof Element) {
      r = n.getBoundingClientRect();
      // innermost only: an element none of whose children sticks out too
      if ([...n.children].some((c) => c.getBoundingClientRect().right > cw + 0.5)) continue;
    } else {
      const range = document.createRange();
      range.selectNodeContents(n);
      r = range.getBoundingClientRect();
    }
    if (r.width === 0 || r.right <= cw + 0.5 || clipped(n instanceof Element ? n : el)) continue;
    const name = `${el?.tagName.toLowerCase()}.${String(el?.className).split(' ').join('.')}`;
    out.push(`${name} [${Math.round(r.left)}..${Math.round(r.right)}] "${(n.textContent ?? '').trim().slice(0, 40)}"`);
  }
  return { sw: document.documentElement.scrollWidth, cw, culprits: out };
}
