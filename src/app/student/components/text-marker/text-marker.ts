import {
  afterNextRender,
  Component,
  DOCUMENT,
  effect,
  inject,
  Injector,
  input,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { addMark, Mark, removeMark } from './mark-ranges';

const HIGHLIGHT_NAME = 'test-marker';
const DRAG_THRESHOLD_PX = 4;

/** Marks of one view. `textLength` reveals whether the content was edited since they were made. */
interface ViewMarks {
  textLength: number;
  marks: Mark[];
}

interface Popup extends Mark {
  x: number;
  y: number;
  above: boolean;
  erase: boolean;
}

/**
 * Lets a candidate select text inside `target` and mark it in yellow.
 *
 * Marks are painted with the CSS Custom Highlight API, so the DOM Angular renders is never
 * modified. They are stored as text offsets per `view`, and repainted when a view is rendered
 * again. They are kept in localStorage until `clear()` is called. Content whose text changes over time must carry `data-no-mark`, or offsets would shift.
 *
 * Must be placed inside the element that goes full screen, otherwise the button is not visible.
 */
@Component({
  selector: 'app-text-marker',
  template: `
    @if (popup(); as p) {
      <button
        type="button"
        class="marker-btn"
        [class.above]="p.above"
        [style.left.px]="p.x"
        [style.top.px]="p.y"
        [attr.aria-label]="p.erase ? 'Remove highlight' : 'Highlight selected text'"
        [title]="p.erase ? 'Remove highlight' : 'Highlight'"
        (pointerdown)="$event.preventDefault()"
        (mousedown)="$event.preventDefault()"
        (click)="apply(p)"
      >
        <i class="fas" [class.fa-highlighter]="!p.erase" [class.fa-eraser]="p.erase"></i>
      </button>
    }
  `,
  styleUrl: './text-marker.css',
})
export class TextMarker implements OnInit, OnDestroy {
  /** Element whose text can be marked. */
  readonly target = input.required<HTMLElement>();
  /** Identifies the content currently shown in `target`; each view keeps its own marks. */
  readonly view = input.required<string>();
  /** localStorage key for the marks, or null while the content is still loading. */
  readonly storageKey = input.required<string | null>();

  protected readonly popup = signal<Popup | null>(null);

  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly listeners = new AbortController();
  private marksByView: Record<string, ViewMarks> = {};
  private pointerDown: { x: number; y: number } | null = null;
  private selectionTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      this.marksByView = this.load(this.storageKey());
    });
    effect(() => {
      this.view();
      this.storageKey();
      this.popup.set(null);
      // The new view's text only exists once Angular has rendered it.
      afterNextRender({ read: () => this.paint() }, { injector: this.injector });
    });
  }

  ngOnInit() {
    if (typeof CSS === 'undefined' || !CSS.highlights) return; // browser too old to mark text

    const { signal } = this.listeners;
    const doc = this.document;

    doc.addEventListener('pointerdown', (e) => this.onPointerDown(e), { signal, capture: true });
    doc.addEventListener('pointerup', (e) => this.onPointerUp(e), { signal, capture: true });
    doc.addEventListener('pointercancel', () => (this.pointerDown = null), { signal });
    doc.addEventListener('click', (e) => this.ignoreClickAfterSelecting(e), {
      signal,
      capture: true,
    });
    // Covers keyboard selection and touch selection handles.
    doc.addEventListener('selectionchange', () => this.scheduleSelectionCheck(), { signal });
    doc.addEventListener('scroll', () => this.popup.set(null), { signal, capture: true });
    doc.addEventListener('scrollend', () => this.scheduleSelectionCheck(), {
      signal,
      capture: true,
    });
    doc.defaultView?.addEventListener('resize', () => this.popup.set(null), { signal });
  }

  ngOnDestroy() {
    this.listeners.abort();
    clearTimeout(this.selectionTimer);
    if (typeof CSS !== 'undefined') CSS.highlights?.delete(HIGHLIGHT_NAME);
  }

  protected apply(popup: Popup) {
    const change = popup.erase ? removeMark : addMark;
    this.marksByView[this.view()] = {
      textLength: this.textLength(this.textNodes()),
      marks: change(this.marks(), popup),
    };
    this.save();
    this.document.getSelection()?.removeAllRanges();
    this.popup.set(null);
    this.paint();
  }

  /** Removes every mark, including the saved ones. */
  clear() {
    this.marksByView = {};
    this.popup.set(null);
    this.paint();
    const key = this.storageKey();
    if (!key) return;
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage is blocked, so nothing was saved.
    }
  }

  private load(key: string | null): Record<string, ViewMarks> {
    if (!key) return {};
    try {
      return JSON.parse(localStorage.getItem(key) ?? '{}');
    } catch {
      return {};
    }
  }

  private save() {
    const key = this.storageKey();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(this.marksByView));
    } catch {
      // Storage is full or blocked: marks still work, but are lost on refresh.
    }
  }

  private marks(): Mark[] {
    return this.marksByView[this.view()]?.marks ?? [];
  }

  private paint() {
    if (typeof CSS === 'undefined' || !CSS.highlights) return;
    const nodes = this.textNodes();
    const saved = this.marksByView[this.view()];
    if (this.storageKey() && saved && saved.textLength !== this.textLength(nodes)) {
      // The test was edited, so the offsets no longer point at the marked words.
      delete this.marksByView[this.view()];
    }
    const ranges = this.marks()
      .map((m) => this.toRange(m, nodes))
      .filter((r) => r !== null);
    CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
  }

  // ===================== SELECTION =====================

  private onPointerDown(event: PointerEvent) {
    if ((event.target as Element).closest?.('app-text-marker')) return;
    this.pointerDown = { x: event.clientX, y: event.clientY };
    this.popup.set(null);
  }

  private onPointerUp(event: PointerEvent) {
    if (!this.pointerDown) return;
    const dragged = this.wasDragged(event);
    const el = event.target as Element;
    // `pointerDown` is still needed by the click event that follows.
    setTimeout(() => {
      this.pointerDown = null;
      this.showForSelection();
      if (!dragged && !this.popup()) this.showForMarkAt(event, el);
    });
  }

  private wasDragged(event: MouseEvent): boolean {
    const from = this.pointerDown;
    return (
      !!from &&
      Math.hypot(event.clientX - from.x, event.clientY - from.y) > DRAG_THRESHOLD_PX
    );
  }

  /** Dragging across an answer option selects its text; it must not also choose that answer. */
  private ignoreClickAfterSelecting(event: MouseEvent) {
    const el = event.target as Node;
    const selection = this.document.getSelection();
    if (
      this.wasDragged(event) &&
      this.target().contains(el) &&
      selection &&
      !selection.isCollapsed &&
      selection.containsNode(el, true)
    ) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  private scheduleSelectionCheck() {
    clearTimeout(this.selectionTimer);
    this.selectionTimer = setTimeout(() => {
      if (!this.pointerDown) this.showForSelection();
    }, 200);
  }

  private showForSelection() {
    const selection = this.document.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) {
      // A popup opened by clicking a mark has no selection behind it, so leave that one open.
      if (!this.popup()?.erase) this.popup.set(null);
      return;
    }
    const nodes = this.textNodes();
    const selected = this.toOffsets(selection.getRangeAt(0), nodes);
    if (!selected) {
      this.popup.set(null);
      return;
    }
    const erase = this.marks().some((m) => m.start <= selected.start && m.end >= selected.end);
    this.showPopup(selected, erase, nodes);
  }

  private showForMarkAt(event: MouseEvent, el: Element) {
    if (!this.target().contains(el) || el.closest('button, input, [role="button"]')) return;
    const nodes = this.textNodes();
    const { clientX: x, clientY: y } = event;
    const mark = this.marks().find((m) =>
      Array.from(this.toRange(m, nodes)?.getClientRects() ?? []).some(
        (r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom,
      ),
    );
    if (mark) this.showPopup(mark, true, nodes);
  }

  private showPopup(mark: Mark, erase: boolean, nodes: Text[]) {
    const rects = Array.from(this.toRange(mark, nodes)?.getClientRects() ?? []).filter(
      (r) => r.width > 0,
    );
    const last = rects.at(-1);
    const area = this.target().getBoundingClientRect();
    if (!last || last.bottom < area.top || last.top > area.bottom) {
      this.popup.set(null);
      return;
    }
    const above = last.bottom + 56 > Math.min(area.bottom, window.innerHeight);
    const x = Math.min(Math.max(last.left + last.width / 2, 28), window.innerWidth - 28);
    this.popup.set({ ...mark, x, y: above ? last.top : last.bottom, above, erase });
  }

  // ===================== TEXT OFFSETS =====================

  private textNodes(): Text[] {
    const walker = this.document.createTreeWalker(
      this.target(),
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      (node) => {
        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        return (node as Element).hasAttribute('data-no-mark')
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_SKIP;
      },
    );
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    return nodes;
  }

  private textLength(nodes: Text[]): number {
    return nodes.reduce((total, node) => total + node.length, 0);
  }

  /** Offsets of the range's text within `nodes`, without surrounding whitespace. */
  private toOffsets(range: Range, nodes: Text[]): Mark | null {
    let position = 0;
    let start = -1;
    let text = '';
    for (const node of nodes) {
      if (range.intersectsNode(node)) {
        const from = node === range.startContainer ? range.startOffset : 0;
        const to = node === range.endContainer ? range.endOffset : node.length;
        if (start < 0) start = position + from;
        text += node.data.slice(from, to);
      }
      position += node.length;
    }
    if (!text.trim()) return null;
    start += text.length - text.trimStart().length;
    return { start, end: start + text.trim().length };
  }

  private toRange(mark: Mark, nodes: Text[]): Range | null {
    const range = this.document.createRange();
    let position = 0;
    let started = false;
    for (const node of nodes) {
      const end = position + node.length;
      if (!started && mark.start < end) {
        range.setStart(node, mark.start - position);
        started = true;
      }
      if (started && mark.end <= end) {
        range.setEnd(node, mark.end - position);
        return range;
      }
      position = end;
    }
    return null;
  }
}
