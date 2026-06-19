export type BudgetRecord = Record<string, unknown>;

export type AutomationConfig = {
  databaseUrl: string;
  httpPort: number;
  flwWebhookSecret: string;
  internalJobKey: string;
  crmApiBaseUrl: string;
  coreApiBaseUrl: string;
  crmBearerToken: string;
  crmPanelTitle: string;
  crmStepTitle: string;
  timezone: string;
  budgetSchema: string;
  budgetTable: string;
  budgetIdColumn: string;
  budgetStatusColumn: string;
  budgetOpeningDateColumn: string;
  budgetOpeningTimeColumn: string;
  budgetSentAtColumn: string;
  budgetOpenStatus: string;
  budgetOpeningRangeStart?: string;
  budgetOpeningRangeEnd?: string;
  budgetContactPhoneColumns: string[];
  budgetLimit: number;
  crmCustomFieldDav: string;
  crmCustomFieldDate: string;
  crmCustomFieldTime: string;
  crmCustomFieldPhone: string;
  crmCustomFieldBuyer: string;
  crmCustomFieldSeller: string;
};

export type FetchEligibleBudgetsArgs = {
  olderThan: Date;
  rangeStart: Date;
  rangeEnd: Date;
};

export type BudgetRepository = {
  fetchEligibleBudgets(args: FetchEligibleBudgetsArgs): Promise<BudgetRecord[]>;
  markBudgetAsSent(budgetId: string, sentAt: Date): Promise<void>;
  close(): Promise<void>;
};

export type CreateCardPayload = {
  stepId: string;
  title: string;
  description?: string;
  monetaryAmount?: number;
  contactIds?: string[];
  customFields?: Record<string, unknown>;
  metadata: Record<string, unknown>;
};

export type ResolveContactArgs = {
  name?: string;
  phoneNumber: string;
};

export type ContactClient = {
  resolveContactId(args: ResolveContactArgs): Promise<string | undefined>;
};

export type PanelCustomFieldDefinition = {
  key: string;
  type: string;
  name?: string;
};

export type PanelContext = {
  panelId: string;
  stepId: string;
  customFields: PanelCustomFieldDefinition[];
};

export type CrmClient = {
  resolvePanelContext(panelTitle: string, stepTitle: string): Promise<PanelContext>;
  createCard(payload: CreateCardPayload): Promise<{ id: string }>;
};

export type AutomationResult = {
  processed: number;
  created: number;
  failed: number;
  skipped: number;
};

export type FollowUpRunOptions = {
  openingRangeStart: string;
  openingRangeEnd: string;
  limit: number;
};
