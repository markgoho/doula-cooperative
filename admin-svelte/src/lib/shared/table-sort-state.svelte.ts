export type SortDirection = 'asc' | 'desc';

export interface TableSortState<TColumn extends string> {
  readonly column: TColumn;
  readonly direction: SortDirection;
  /** Same column flips the direction; a new column sorts ascending. */
  sort(column: TColumn): void;
}

/** Sort state for a table with sortable headers. Call during component init. */
export function createTableSortState<TColumn extends string>(options: {
  defaultColumn: TColumn;
  defaultDirection: SortDirection;
}): TableSortState<TColumn> {
  let column = $state<TColumn>(options.defaultColumn);
  let direction = $state<SortDirection>(options.defaultDirection);

  return {
    get column() {
      return column;
    },
    get direction() {
      return direction;
    },
    sort(next) {
      if (column === next) {
        direction = direction === 'asc' ? 'desc' : 'asc';
      } else {
        column = next;
        direction = 'asc';
      }
    },
  };
}
