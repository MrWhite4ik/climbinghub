import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { GradeConverterComponent } from './grade-converter.component';

/** Ionic patches `textContent` on some components, so read the rendered markup. */
function text(element: Element | null): string {
  return (element?.innerHTML ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('GradeConverterComponent', () => {
  let fixture: ComponentFixture<GradeConverterComponent>;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [GradeConverterComponent] }).compileComponents();
    fixture = TestBed.createComponent(GradeConverterComponent);
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  async function type(grade: string): Promise<void> {
    fixture.componentInstance.setGrade(grade);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('shows a boulder grade in both scales', async () => {
    await type('7c+');

    expect(text(host.querySelector('[data-testid="conversion-font"]'))).toContain('7C+');
    expect(text(host.querySelector('[data-testid="conversion-v"]'))).toContain('V10');
  });

  it('shows both Font grades when a V grade covers two', async () => {
    await type('V8');

    expect(text(host.querySelector('[data-testid="conversion-font"]'))).toContain('7B/7B+');
  });

  it('explains why a grade could not be read', async () => {
    await type('6C/7A');

    expect(text(host.querySelector('[data-testid="grade-error"]'))).toContain('two neighbouring grades');
    expect(host.querySelector('[data-testid="conversion-v"]')).toBeNull();
  });

  it('shows nothing for an empty box', async () => {
    await type('   ');

    expect(host.querySelector('[data-testid="grade-error"]')).toBeNull();
    expect(host.querySelector('[data-testid="conversion-v"]')).toBeNull();
  });

  it('converts route grades after switching to routes', async () => {
    fixture.componentInstance.setFamily('route');
    await type('7c');

    expect(text(host.querySelector('[data-testid="conversion-yds"]'))).toContain('5.12d');
  });

  it('lists the whole table for the chosen family', async () => {
    const rows = Array.from(host.querySelectorAll('[data-testid="table-row"]'), (row) => text(row));

    expect(rows).toHaveLength(24);
    expect(rows).toContain('7B+ V8 140');
  });
});
