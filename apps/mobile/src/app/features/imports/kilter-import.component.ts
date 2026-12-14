import { Component, computed, inject, output, signal } from '@angular/core';
import {
  parseKilterCsv,
  planKilterImport,
  type KilterEntry,
  type KilterImportPlan,
  type KilterImportResult,
} from '@climbinghub/shared';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, cloudUploadOutline, documentTextOutline } from 'ionicons/icons';

import { errorMessages } from '../../core/api-errors';
import { deviceTimeZone, formatSessionDate } from '../../core/dates';
import { LogbookApi } from '../../core/logbook-api.service';
import { TEXTS } from '../../texts';

type Step = 'choose' | 'preview' | 'importing' | 'done';

/**
 * Imports a Kilter Board logbook (BoardLib's CSV). The file is read and
 * checked in the browser and shown as a preview; nothing is saved until the
 * climber confirms. The API plans the import again from the entries.
 */
@Component({
  selector: 'app-kilter-import',
  templateUrl: 'kilter-import.component.html',
  styleUrls: ['kilter-import.component.scss'],
  host: { class: 'ion-page' },
  imports: [IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonText, IonTitle, IonToolbar],
})
export class KilterImportComponent {
  private readonly api = inject(LogbookApi);
  protected readonly texts = TEXTS.kilterImport;
  protected readonly formatSessionDate = formatSessionDate;
  protected readonly timeZone = deviceTimeZone();

  /** The sheet should close. */
  readonly closed = output<void>();
  /** The climber wants to see the imported days. */
  readonly viewLog = output<void>();

  protected readonly step = signal<Step>('choose');
  protected readonly fileName = signal('');
  protected readonly errors = signal<string[]>([]);
  private readonly entries = signal<KilterEntry[]>([]);
  protected readonly plan = signal<KilterImportPlan | null>(null);
  /** Rows the file or the plan leaves out, with the reason. */
  protected readonly leftOut = signal<string[]>([]);
  protected readonly result = signal<KilterImportResult | null>(null);

  protected readonly range = computed(() => {
    const summary = this.plan()?.summary;
    return summary?.from && summary.to
      ? this.texts.range(formatSessionDate(summary.from), formatSessionDate(summary.to))
      : '';
  });

  constructor() {
    addIcons({ checkmarkCircleOutline, cloudUploadOutline, documentTextOutline });
  }

  protected async onFileChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // choosing the same file again still fires a change
    if (file) this.load(await file.text(), file.name);
  }

  /** Reads a logbook and shows what would be imported. */
  load(text: string, fileName: string): void {
    this.fileName.set(fileName);
    this.result.set(null);
    const parsed = parseKilterCsv(text);
    const fatal = parsed.problems.find((problem) => problem.line === 1);
    if (fatal || parsed.entries.length === 0) {
      this.errors.set([fatal?.message ?? this.texts.notALogbook]);
      this.plan.set(null);
      this.step.set('choose');
      return;
    }
    const plan = planKilterImport(parsed.entries);
    this.entries.set(parsed.entries);
    this.plan.set(plan);
    this.leftOut.set([...parsed.problems.map((p) => `Line ${p.line}: ${p.message}`), ...plan.problems]);
    this.errors.set([]);
    this.step.set('preview');
  }

  protected async confirm(): Promise<void> {
    this.step.set('importing');
    this.errors.set([]);
    try {
      this.result.set(await this.api.importKilter({ timeZone: this.timeZone, entries: this.entries() }));
      this.step.set('done');
    } catch (error) {
      this.errors.set(errorMessages(error));
      this.step.set('preview');
    }
  }
}
