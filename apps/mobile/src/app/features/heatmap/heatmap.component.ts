import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { heatmapGrid, type DateRange, type HeatmapCell, type HeatmapDayDto } from '@climbinghub/shared';

import { formatLongDate, formatSessionDate, formatShortMonth, shortWeekdays } from '../../core/dates';
import { GradeDisplayService } from '../../core/grade-display.service';
import { TEXTS } from '../../texts';

interface Tooltip {
  date: string;
  summary: string;
  /** Position of the cell's top centre, relative to the heatmap frame. */
  x: number;
  y: number;
  align: 'start' | 'center' | 'end';
}

/** Keys that move the focused day, and by how many days. */
const MOVES: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

/**
 * A GitHub-style calendar of climbing days: weeks as columns, Monday on top.
 * Keyboard: arrow keys move by day and week, Home/End jump to the first and
 * last day, Enter or Space selects. Every day has a spoken label, so the
 * colour is never the only way to read it.
 */
@Component({
  selector: 'app-heatmap',
  templateUrl: 'heatmap.component.html',
  styleUrls: ['heatmap.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.loading]': 'loading()' },
})
export class HeatmapComponent {
  private readonly grades = inject(GradeDisplayService);
  protected readonly texts = TEXTS.heatmap;
  protected readonly summaryTexts = TEXTS.summary;

  readonly range = input.required<DateRange>();
  readonly days = input<readonly HeatmapDayDto[]>([]);
  /** Today's local date: where keyboard focus starts, and the last day that can be chosen. */
  readonly today = input.required<string>();
  /** Accessible name of the grid, e.g. "Climbing days in the last 12 months". */
  readonly label = input.required<string>();
  readonly loading = input(false);

  /** A day with climbing was chosen with a tap, a click, Enter or Space: open it. */
  readonly dayOpened = output<string>();

  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');

  protected readonly weekdays = shortWeekdays();
  protected readonly grid = computed(() => heatmapGrid(this.range(), this.days()));
  /** The grid as seven rows (Monday to Sunday) for the ARIA grid pattern. */
  protected readonly rows = computed(() =>
    Array.from({ length: 7 }, (_, weekday) => this.grid().weeks.map((week) => week[weekday]!)),
  );
  protected readonly monthLabels = computed(() =>
    this.grid().months.map((label) => ({ ...label, name: formatShortMonth(label.month) })),
  );

  /** Last day that can be focused: the end of the range, or today if that comes first. */
  private readonly lastDay = computed(() => (this.range().to < this.today() ? this.range().to : this.today()));
  private readonly focusDate = signal<string | null>(null);
  /** The day that takes keyboard focus (roving tabindex). */
  protected readonly activeDate = computed(() => {
    const date = this.focusDate();
    return date && date >= this.range().from && date <= this.lastDay() ? date : this.lastDay();
  });
  protected readonly selectedDate = signal<string | null>(null);
  protected readonly tooltip = signal<Tooltip | null>(null);

  constructor() {
    // Show the newest weeks first: on a phone the year does not fit on screen.
    effect(() => {
      this.grid();
      const scroller = this.scroller().nativeElement;
      requestAnimationFrame(() => (scroller.scrollLeft = scroller.scrollWidth));
    });
  }

  protected isSelectable(cell: HeatmapCell): boolean {
    return cell.inRange && cell.date <= this.lastDay();
  }

  /** "7 climbs · 6 sends · hardest 7C", in the user's grade scales. */
  protected summary(cell: HeatmapCell): string {
    const day = cell.day;
    if (!day) return this.texts.noClimbing;
    const hardest = this.grades.hardest(day.hardestSend);
    return [
      this.summaryTexts.climbs(day.ascentCount),
      this.summaryTexts.sends(day.sendCount),
      ...(hardest.length > 0 ? [`${this.summaryTexts.hardest} ${hardest.join(' / ')}`] : []),
    ].join(' · ');
  }

  /** What a screen reader says for a day: "Sunday 6 December 2026: 7 climbs · 6 sends · hardest 7C. Press Enter to open." */
  protected cellLabel(cell: HeatmapCell): string {
    const label = `${formatLongDate(cell.date)}: ${this.summary(cell)}`;
    return cell.day ? `${label}. ${this.texts.openHint}` : label;
  }

  protected showTooltip(cell: HeatmapCell, target: EventTarget | null): void {
    if (!this.isSelectable(cell) || !(target instanceof HTMLElement)) return;
    const frame = this.frame().nativeElement.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const x = box.left + box.width / 2 - frame.left;
    const edge = 96; // about half a tooltip: closer than this to a side, align to that side
    this.tooltip.set({
      date: formatSessionDate(cell.date),
      summary: this.summary(cell),
      x,
      y: box.top - frame.top,
      align: x < edge ? 'start' : x > frame.width - edge ? 'end' : 'center',
    });
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected select(cell: HeatmapCell, target: EventTarget | null): void {
    if (!this.isSelectable(cell)) return;
    this.focusDate.set(cell.date);
    this.selectedDate.set(cell.date);
    this.showTooltip(cell, target);
    if (cell.day) this.dayOpened.emit(cell.date);
  }

  protected onFocus(cell: HeatmapCell, target: EventTarget | null): void {
    this.focusDate.set(cell.date);
    this.showTooltip(cell, target);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const current = this.activeDate();
    let next: string | null = null;
    if (event.key in MOVES) next = shiftDate(current, MOVES[event.key]!);
    else if (event.key === 'Home') next = this.range().from;
    else if (event.key === 'End') next = this.lastDay();
    else if (event.key === 'Escape') {
      this.hideTooltip();
      return;
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const cell = this.grid()
        .weeks.flat()
        .find((c) => c.date === current);
      if (cell) this.select(cell, event.target);
      return;
    } else return;

    event.preventDefault();
    if (next < this.range().from || next > this.lastDay()) return;
    this.focusDate.set(next);
    // Focus after Angular has moved the roving tabindex.
    requestAnimationFrame(() => {
      const cell = this.scroller().nativeElement.querySelector<HTMLElement>(`[data-date="${next}"]`);
      cell?.focus();
      cell?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }
}

function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
