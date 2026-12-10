import { Component, computed, signal } from '@angular/core';
import {
  convertGrade,
  GRADE_SYSTEMS,
  gradeLabels,
  parseGrade,
  type GradeFamily,
  type GradeSystem,
} from '@climbinghub/shared';
import {
  IonAccordion,
  IonAccordionGroup,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonText,
} from '@ionic/angular';
import type { SegmentChangeEventDetail } from '@ionic/angular';

import { TEXTS } from '../../texts';

interface Conversion {
  system: GradeSystem;
  label: string;
}

/** Type any grade and see it in every scale of its family. */
@Component({
  selector: 'app-grade-converter',
  templateUrl: 'grade-converter.component.html',
  styleUrls: ['grade-converter.component.scss'],
  imports: [
    IonAccordion,
    IonAccordionGroup,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonText,
  ],
})
export class GradeConverterComponent {
  protected readonly texts = TEXTS.gradeConverter;

  protected readonly family = signal<GradeFamily>('boulder');
  protected readonly grade = signal('');

  protected readonly result = computed(() => parseGrade(this.grade(), this.family()));

  protected readonly conversions = computed<Conversion[]>(() => {
    const result = this.result();
    if (!result.ok) return [];
    return GRADE_SYSTEMS[this.family()].map((system) => ({ system, label: convertGrade(result.grade, system) }));
  });

  protected readonly error = computed(() => {
    const result = this.result();
    return result.ok ? '' : this.texts.errors[result.reason];
  });

  /** Every grade of the finer scale, with the other scale next to it. */
  protected readonly table = computed(() => {
    const family = this.family();
    const [main, other] = GRADE_SYSTEMS[family] as [GradeSystem, GradeSystem];
    const rows = gradeLabels(main).map((label) => {
      const parsed = parseGrade(label, family);
      if (!parsed.ok) throw new Error(`Grade table entry ${label} does not parse`);
      return { label, other: convertGrade(parsed.grade, other), difficulty: parsed.grade.difficulty };
    });
    return { main, other, rows };
  });

  setFamily(family: GradeFamily): void {
    this.family.set(family);
  }

  setGrade(grade: string): void {
    this.grade.set(grade);
  }

  protected onFamilyChange(event: CustomEvent<SegmentChangeEventDetail>): void {
    const value = event.detail.value;
    if (value === 'boulder' || value === 'route') this.setFamily(value);
  }

  protected onGradeInput(event: CustomEvent<{ value?: string | null }>): void {
    this.setGrade(event.detail.value ?? '');
  }
}
