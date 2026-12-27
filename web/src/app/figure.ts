import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SqlBlock } from './sql-block';

export interface DataTable {
  caption: string;
  head: string[];
  rows: string[][];
}

/** One finding: a title that says it, the sentences, the drawing, the same data as a table for screen readers, and the SQL */
@Component({
  selector: 'app-figure',
  imports: [SqlBlock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <figcaption>
        <h4>{{ title() }}</h4>
        @for (sentence of text(); track $index) {
          <p>{{ sentence }}</p>
        }
      </figcaption>
      <div class="drawing">
        <ng-content />
      </div>
      <div class="sr">
        <table>
          <caption>
            {{
              table().caption
            }}
          </caption>
          <thead>
            <tr>
              @for (name of table().head; track $index) {
                <th scope="col">{{ name }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of table().rows; track $index) {
              <tr>
                @for (value of row; track $index) {
                  <td>{{ value }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-sql [sql]="sql()" [version]="version()" />
    </figure>
  `,
  styleUrl: './figure.css',
})
export class Figure {
  readonly title = input.required<string>();
  readonly text = input.required<string[]>();
  readonly table = input.required<DataTable>();
  readonly sql = input.required<string>();
  readonly version = input.required<string>();
}
