import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { sqlParts } from './logic/sql';

@Component({
  selector: 'app-sql',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details>
      <summary>Show the SQL behind this drawing</summary>
      <pre><code>@for (part of parts(); track $index) {<span [class]="'sql-' + part.kind">{{ part.text }}</span>}</code></pre>
      <p>It ran on ClickHouse {{ version() }}, over all answers of all exams.</p>
    </details>
  `,
  styleUrl: './sql-block.css',
})
export class SqlBlock {
  readonly sql = input.required<string>();
  readonly version = input.required<string>();
  protected readonly parts = computed(() => sqlParts(this.sql()));
}
