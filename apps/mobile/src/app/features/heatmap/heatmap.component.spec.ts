import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import type { HeatmapDayDto } from '@climbinghub/shared';

import { GradeDisplayService } from '../../core/grade-display.service';

import { HeatmapComponent } from './heatmap.component';

const day = (date: string, ascentCount: number, boulder?: number): HeatmapDayDto => ({
  date,
  sessionCount: 1,
  ascentCount,
  sendCount: ascentCount - 1,
  hardestSend: boulder === undefined ? {} : { boulder },
});

describe('HeatmapComponent', () => {
  let fixture: ComponentFixture<HeatmapComponent>;
  let host: HTMLElement;

  // The test DOM has no layout, so no scrollIntoView; the component calls it when moving focus.
  beforeAll(() => {
    Element.prototype.scrollIntoView ??= () => undefined;
  });

  async function render(days: HeatmapDayDto[], today = '2026-12-13'): Promise<void> {
    await TestBed.configureTestingModule({ imports: [HeatmapComponent] }).compileComponents();
    fixture = TestBed.createComponent(HeatmapComponent);
    fixture.componentRef.setInput('range', { from: '2026-11-30', to: '2026-12-13' });
    fixture.componentRef.setInput('days', days);
    fixture.componentRef.setInput('today', today);
    fixture.componentRef.setInput('label', 'Climbing days in the last 12 months');
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const cell = (date: string) => host.querySelector<HTMLElement>(`[data-date="${date}"]`);
  const focused = () => (document.activeElement as HTMLElement | null)?.dataset['date'];

  function press(key: string): Promise<void> {
    (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
    // Focus moves on the next animation frame.
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  it('is a grid of seven weekday rows with a name', async () => {
    await render([]);

    const grid = host.querySelector('[role="grid"]');
    expect(grid?.getAttribute('aria-label')).toBe('Climbing days in the last 12 months');
    const rows = host.querySelectorAll('[role="row"]');
    expect(rows).toHaveLength(7);
    expect(rows[0]?.querySelector('[role="rowheader"]')?.innerHTML).toContain('Mon');
    expect(rows[0]?.querySelectorAll('[data-date]')).toHaveLength(2);
  });

  it('shades days relative to the busiest day', async () => {
    await render([day('2026-12-01', 2, 130), day('2026-12-06', 8, 150)]);

    expect(cell('2026-12-01')?.dataset['level']).toBe('1');
    expect(cell('2026-12-06')?.dataset['level']).toBe('4');
    expect(cell('2026-12-02')?.dataset['level']).toBe('0');
  });

  it('describes every day in words, grades in the chosen scale', async () => {
    await render([day('2026-12-06', 8, 150)]);
    TestBed.inject(GradeDisplayService).scales.set({ boulder: 'v', route: 'french' });
    fixture.detectChanges();

    expect(cell('2026-12-06')?.getAttribute('aria-label')).toBe(
      'Sunday 6 December 2026: 8 climbs · 7 sends · hardest V9. Press Enter to open.',
    );
    expect(cell('2026-12-05')?.getAttribute('aria-label')).toBe('Saturday 5 December 2026: No climbing');
  });

  it('cannot reach days after today', async () => {
    await render([], '2026-12-10');

    expect(cell('2026-12-10')).not.toBeNull();
    expect(cell('2026-12-11')).toBeNull();
  });

  it('lets the keyboard start on today and move by day and week', async () => {
    await render([]);

    expect(cell('2026-12-13')?.getAttribute('tabindex')).toBe('0');
    expect(cell('2026-12-12')?.getAttribute('tabindex')).toBe('-1');

    cell('2026-12-13')!.focus();
    await press('ArrowLeft');
    expect(focused()).toBe('2026-12-06');
    await press('ArrowUp');
    expect(focused()).toBe('2026-12-05');
    await press('Home');
    expect(focused()).toBe('2026-11-30');
    await press('ArrowLeft'); // before the range: stays
    expect(focused()).toBe('2026-11-30');
    await press('End');
    expect(focused()).toBe('2026-12-13');
    expect(cell('2026-12-13')?.getAttribute('tabindex')).toBe('0');
  });

  it('opens a climbing day with a click or Enter and shows its summary', async () => {
    await render([day('2026-12-06', 8, 150), day('2026-12-02', 3, 120)]);
    const opened: string[] = [];
    fixture.componentInstance.dayOpened.subscribe((date) => opened.push(date));

    cell('2026-12-06')!.click();
    fixture.detectChanges();
    expect(cell('2026-12-06')?.getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('[data-testid="heatmap-tooltip"]')?.innerHTML).toContain(
      '8 climbs · 7 sends · hardest 7C',
    );

    cell('2026-12-02')!.focus();
    cell('2026-12-02')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(opened).toEqual(['2026-12-06', '2026-12-02']);
  });

  it('only shows the summary of a day without climbing', async () => {
    await render([day('2026-12-06', 8, 150)]);
    const opened: string[] = [];
    fixture.componentInstance.dayOpened.subscribe((date) => opened.push(date));

    cell('2026-12-01')!.click();
    fixture.detectChanges();

    expect(opened).toEqual([]);
    expect(host.querySelector('[data-testid="heatmap-tooltip"]')?.innerHTML).toContain('No climbing');
  });

  it('tells screen readers which days can be opened', async () => {
    await render([day('2026-12-06', 8, 150)]);

    expect(cell('2026-12-06')?.getAttribute('aria-label')).toContain('Press Enter to open.');
    expect(cell('2026-12-05')?.getAttribute('aria-label')).not.toContain('Enter');
  });

  it('has a legend from less to more', async () => {
    await render([]);

    const legend = host.querySelector('.legend');
    expect(legend?.getAttribute('role')).toBe('img');
    expect(legend?.querySelectorAll('.cell')).toHaveLength(5);
  });
});
