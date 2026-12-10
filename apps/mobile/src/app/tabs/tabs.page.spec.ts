import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TabsPage } from './tabs.page';

/**
 * Ionic patches `textContent` and `childNodes` on some components (its slot
 * polyfill), so read the rendered markup instead.
 */
function renderedText(element: Element): string {
  return element.innerHTML.replace(/<[^>]*>/g, '').trim();
}

describe('TabsPage', () => {
  it('shows the Log, Map and Profile tabs', async () => {
    await TestBed.configureTestingModule({
      imports: [TabsPage],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(TabsPage);
    fixture.detectChanges();

    const labels = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('ion-tab-button ion-label'),
      renderedText,
    );
    expect(labels).toEqual(['Log', 'Map', 'Profile']);
  });
});
