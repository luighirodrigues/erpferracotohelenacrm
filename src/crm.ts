import { flattenPanelCustomFields } from "./custom-fields.js";
import { normalizePhoneForApi } from "./phone.js";
import type {
  ContactClient,
  CreateCardPayload,
  CrmClient,
  PanelContext,
  PanelCustomFieldDefinition,
  ResolveContactArgs
} from "./types.js";

type PanelResponse = {
  items?: Panel[];
};

type Panel = {
  id?: string;
  title?: string;
  steps?: PanelStep[];
};

type ApiCustomField = {
  key?: string | null;
  type?: string;
  name?: string | null;
  children?: ApiCustomField[] | null;
};

type PanelStep = {
  id?: string;
  title?: string;
};

export class WtsCrmClient implements CrmClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string, private readonly bearerToken: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  async resolvePanelContext(panelTitle: string, stepTitle: string): Promise<PanelContext> {
    const url = new URL(`${this.baseUrl}/v2/panel`);
    url.searchParams.set("Title", panelTitle);
    url.searchParams.set("PageSize", "100");
    url.searchParams.append("IncludeDetails", "Steps");

    const response = await fetch(url, {
      headers: this.headers()
    });

    if (!response.ok) {
      throw new Error(`Failed to list CRM panels: ${response.status} ${await response.text()}`);
    }

    const data = (await response.json()) as PanelResponse;
    const panel = data.items?.find((item) => sameName(item.title, panelTitle));
    const step = panel?.steps?.find((item) => sameName(item.title, stepTitle));

    if (!panel?.id) {
      throw new Error(`CRM panel not found: ${panelTitle}`);
    }

    if (!step?.id) {
      throw new Error(`CRM step not found in panel ${panelTitle}: ${stepTitle}`);
    }

    const customFields = await this.fetchPanelCustomFields(panel.id);

    return {
      panelId: panel.id,
      stepId: step.id,
      customFields
    };
  }

  async createCard(payload: CreateCardPayload): Promise<{ id: string }> {
    const response = await fetch(`${this.baseUrl}/v2/panel/card`, {
      method: "POST",
      headers: {
        ...this.headers(),
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Failed to create CRM card: ${response.status} ${await response.text()}`);
    }

    return (await response.json()) as { id: string };
  }

  private async fetchPanelCustomFields(panelId: string): Promise<PanelCustomFieldDefinition[]> {
    const response = await fetch(`${this.baseUrl}/v1/panel/${panelId}/custom-fields`, {
      headers: this.headers()
    });

    if (!response.ok) {
      throw new Error(`Failed to list panel custom fields: ${response.status} ${await response.text()}`);
    }

    const data = (await response.json()) as ApiCustomField[];
    return flattenPanelCustomFields(
      data.flatMap((field) => flattenApiCustomField(field)).filter((field): field is PanelCustomFieldDefinition => Boolean(field.key))
    );
  }

  private headers(): Record<string, string> {
    return {
      authorization: `Bearer ${this.bearerToken}`
    };
  }
}

function flattenApiCustomField(field: ApiCustomField): PanelCustomFieldDefinition[] {
  const current =
    field.key && field.type
      ? [
          {
            key: field.key,
            type: field.type,
            name: field.name ?? undefined
          }
        ]
      : [];

  const children = field.children?.flatMap((child) => flattenApiCustomField(child)) ?? [];
  return [...current, ...children];
}

export class WtsCoreContactClient implements ContactClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string, private readonly bearerToken: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  async resolveContactId(args: ResolveContactArgs): Promise<string | undefined> {
    const phoneNumber = normalizePhoneForApi(args.phoneNumber);

    if (!phoneNumber) {
      return undefined;
    }

    const response = await fetch(`${this.baseUrl}/v1/contact`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.bearerToken}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        name: args.name,
        phoneNumber,
        options: {
          upsert: true,
          getIfExists: true
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to resolve contact ${phoneNumber}: ${response.status} ${await response.text()}`);
    }

    const contact = (await response.json()) as { id?: string };
    return contact.id;
  }
}

function sameName(left: string | undefined, right: string): boolean {
  return left?.trim().toLocaleLowerCase("pt-BR") === right.trim().toLocaleLowerCase("pt-BR");
}
