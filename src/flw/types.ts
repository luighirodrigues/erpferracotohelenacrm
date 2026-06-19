export type FlwAgentDetailsDto = {
  email?: string | null;
};

export type FlwSessionDto = {
  id: string;
  startAt: string;
  endAt: string | null;
  contactId: string | null;
  userId: string | null;
  agentDetails?: FlwAgentDetailsDto | null;
  status: string;
  departmentId?: string | null;
};

export type FlwMessageDetailsDto = {
  file?: {
    publicUrl?: string | null;
  } | null;
  [key: string]: unknown;
};

export type FlwMessageDto = {
  id: string;
  sessionId: string;
  direction: string;
  origin: string;
  type: string;
  text: string | null;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
  details?: FlwMessageDetailsDto | null;
};

export type FlwWebhookIngestResult = {
  accepted: boolean;
  event: string;
  storedSession: boolean;
  storedMessage: boolean;
};

export type FlwRawRepository = {
  upsertSession(input: { clientId: string; session: FlwSessionDto; source: string }): Promise<void>;
  upsertMessage(input: { clientId: string; message: FlwMessageDto; source: string }): Promise<void>;
};
