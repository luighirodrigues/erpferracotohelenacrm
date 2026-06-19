import pg from "pg";
import type { FlwMessageDto, FlwRawRepository, FlwSessionDto } from "./types.js";

export class PgFlwRawRepository implements FlwRawRepository {
  constructor(private readonly pool: pg.Pool) {}

  async upsertSession(input: { clientId: string; session: FlwSessionDto; source: string }): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO raw.flw_sessions (id, client_id, payload_json, source, fetched_at)
        VALUES ($1, $2, $3::jsonb, $4, NOW())
        ON CONFLICT (id) DO UPDATE SET
          payload_json = EXCLUDED.payload_json,
          source = EXCLUDED.source,
          fetched_at = NOW()
      `,
      [input.session.id, input.clientId, JSON.stringify(input.session), input.source]
    );
  }

  async upsertMessage(input: { clientId: string; message: FlwMessageDto; source: string }): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO raw.flw_messages (id, client_id, session_id, payload_json, source, fetched_at)
        VALUES ($1, $2, $3, $4::jsonb, $5, NOW())
        ON CONFLICT (id) DO UPDATE SET
          payload_json = EXCLUDED.payload_json,
          source = EXCLUDED.source,
          fetched_at = NOW()
      `,
      [input.message.id, input.clientId, input.message.sessionId, JSON.stringify(input.message), input.source]
    );
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
