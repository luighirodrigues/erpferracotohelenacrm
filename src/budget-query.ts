export type QueryConfig = {
  schema: string;
  table: string;
  idColumn: string;
  statusColumn: string;
  openingDateColumn: string;
  openingTimeColumn: string;
  sentAtColumn: string;
};

type MarkSentQueryConfig = {
  schema: string;
  table: string;
  idColumn: string;
  sentAtColumn: string;
};

export type FetchBudgetsQueryArgs = QueryConfig & {
  openStatus: string;
  olderThan: Date;
  rangeStart: Date;
  rangeEnd: Date;
  limit: number;
};

export type MarkSentQueryArgs = MarkSentQueryConfig & {
  budgetId: string;
  sentAt: Date;
};

export type SqlQuery = {
  text: string;
  values: unknown[];
};

export function buildFetchBudgetsQuery(args: FetchBudgetsQueryArgs): SqlQuery {
  const tableName = `${quoteIdentifier(args.schema)}.${quoteIdentifier(args.table)}`;
  const statusColumn = quoteIdentifier(args.statusColumn);
  const openingDateColumn = quoteIdentifier(args.openingDateColumn);
  const openingTimeColumn = quoteIdentifier(args.openingTimeColumn);
  const sentAtColumn = quoteIdentifier(args.sentAtColumn);
  const openedAtExpression = `(budget.${openingDateColumn}::date + budget.${openingTimeColumn}::time)`;

  return {
    text: `
WITH eligible_budgets AS (
  SELECT
    budget.*,
    ${openedAtExpression} AS budget_opened_at
  FROM ${tableName} AS budget
)
SELECT *
FROM eligible_budgets AS budget
WHERE budget.${sentAtColumn} IS NULL
  AND budget.${statusColumn} = $1
  AND budget_opened_at < $2
  AND budget_opened_at >= $3
  AND budget_opened_at < $4
ORDER BY budget_opened_at ASC
LIMIT $5
`.trim(),
    values: [args.openStatus, args.olderThan, args.rangeStart, args.rangeEnd, args.limit]
  };
}

export function buildMarkSentQuery(args: MarkSentQueryArgs): SqlQuery {
  const tableName = `${quoteIdentifier(args.schema)}.${quoteIdentifier(args.table)}`;

  return {
    text: `
UPDATE ${tableName}
SET ${quoteIdentifier(args.sentAtColumn)} = $1
WHERE ${quoteIdentifier(args.idColumn)} = $2
  AND ${quoteIdentifier(args.sentAtColumn)} IS NULL
`.trim(),
    values: [args.sentAt, args.budgetId]
  };
}

export function quoteIdentifier(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
    throw new Error(`Invalid SQL identifier: ${value}`);
  }

  return `"${value}"`;
}
