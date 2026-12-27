import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Exam } from '../../../contract';
import { toAddress } from './logic/address';
import { headline, headlineWords, nounsOf } from './logic/runs';
import { capital, countWord, day, scoreWords } from './logic/words';
import { ScoreGrid } from './score-grid';
import { Store } from './store';

@Component({
  selector: 'app-head',
  imports: [ScoreGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './head.html',
  styleUrl: './head.css',
})
export class Head {
  readonly chosen = input.required<Exam>();
  private readonly store = inject(Store);

  protected readonly count = computed(() => capital(countWord(this.store.exams().length)));
  protected readonly many = computed(() => this.store.exams().length !== 1);

  protected readonly candidates = computed(() =>
    this.store.exams().map((exam, index) => {
      const files = this.store.filesOf(exam);
      const top = headline(exam, files);
      return {
        exam,
        address: toAddress(exam.id),
        seed: index * 40,
        top,
        score: top ? scoreWords(top.score.right, top.score.asked) : '',
        which: top ? headlineWords(exam, top, nounsOf(files)) : 'No run yet',
        label: `${exam.agent.name}${top ? `: ${scoreWords(top.score.right, top.score.asked)} right` : ''}. Show its answer sheet`,
      };
    }),
  );

  protected readonly lastExam = computed(() => {
    const times = this.store
      .exams()
      .flatMap((exam) => this.store.runsOf(exam).map((run) => run.at));
    return times.length > 0 ? day(times.reduce((a, b) => (a > b ? a : b))) : '';
  });
}
