import pg from "pg";
import { buildFetchBudgetsQuery, buildMarkSentQuery } from "./budget-query.js";
import type { AutomationConfig, BudgetRecord, BudgetRepository, FetchEligibleBudgetsArgs } from "./types.js";

export class PgBudgetRepository implements BudgetRepository {
  private readonly pool: pg.Pool;

  constructor(private readonly config: AutomationConfig) {
    this.pool = new pg.Pool({
      connectionString: config.databaseUrl
    });
  }

  async fetchEligibleBudgets(args: FetchEligibleBudgetsArgs): Promise<BudgetRecord[]> {
    const query = buildFetchBudgetsQuery({
      schema: this.config.budgetSchema,
      table: this.config.budgetTable,
      idColumn: this.config.budgetIdColumn,
      statusColumn: this.config.budgetStatusColumn,
      openingDateColumn: this.config.budgetOpeningDateColumn,
      openingTimeColumn: this.config.budgetOpeningTimeColumn,
      sentAtColumn: this.config.budgetSentAtColumn,
      openStatus: this.config.budgetOpenStatus,
      olderThan: args.olderThan,
      rangeStart: args.rangeStart,
      rangeEnd: args.rangeEnd,
      limit: this.config.budgetLimit
    });
    const result = await this.pool.query(query.text, query.values);
    return result.rows;
  }

  async markBudgetAsSent(budgetId: string, sentAt: Date): Promise<void> {
    const query = buildMarkSentQuery({
      schema: this.config.budgetSchema,
      table: this.config.budgetTable,
      idColumn: this.config.budgetIdColumn,
      sentAtColumn: this.config.budgetSentAtColumn,
      budgetId,
      sentAt
    });
    await this.pool.query(query.text, query.values);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
