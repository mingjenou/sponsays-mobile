import type { NewPlannedExperience, PlannedExperience } from './types';

export type PlannedRow = {
  id: string; user_id: string; recommendation_id: string | null; external_place_id: string;
  provider: string; place_name: string; description: string | null; source_url: string | null; source_name: string | null; source_type: string | null;
  candidate_kind: 'PLACE' | 'EVENT' | 'ACTIVITY'; ends_at: string | null; time_zone: string | null;
  address: string | null; latitude: number | null; longitude: number | null; category: string | null;
  planned_for: string; status: 'planned' | 'completed' | 'cancelled'; calendar_event_id: string | null;
  notification_id: string | null; reminder_offset_minutes: number | null;
  estimated_duration_minutes: number | null; created_at: string; updated_at: string;
};

export type PlannedInsertValues = Omit<PlannedRow, 'created_at' | 'updated_at'>;

export interface PlannedPersistenceGateway {
  upsert: (values: PlannedInsertValues) => Promise<{ data: PlannedRow | null; error: unknown }>;
  listUpcoming: (userId: string, nowIso: string) => Promise<{ data: PlannedRow[] | null; error: unknown }>;
}

export const mapPlannedRow = (row: PlannedRow): PlannedExperience => ({
  id: row.id, userId: row.user_id,
  ...(row.recommendation_id ? { recommendationId: row.recommendation_id } : {}),
  externalPlaceId: row.external_place_id, provider: row.provider, placeName: row.place_name,
  candidateKind: row.candidate_kind,
  ...(row.description ? { description: row.description } : {}),
  ...(row.source_url ? { sourceUrl: row.source_url } : {}),
  ...(row.source_name ? { sourceName: row.source_name } : {}),
  ...(row.source_type ? { sourceType: row.source_type } : {}),
  ...(row.address ? { address: row.address } : {}),
  ...(row.latitude === null ? {} : { latitude: row.latitude }),
  ...(row.longitude === null ? {} : { longitude: row.longitude }),
  ...(row.category ? { category: row.category } : {}),
  plannedFor: row.planned_for, status: row.status,
  ...(row.time_zone ? { timeZone: row.time_zone } : {}),
  ...(row.ends_at ? { endsAt: row.ends_at } : {}),
  ...(row.calendar_event_id ? { calendarEventId: row.calendar_event_id } : {}),
  ...(row.notification_id ? { notificationId: row.notification_id } : {}),
  reminderOffsetMinutes: row.reminder_offset_minutes as PlannedExperience['reminderOffsetMinutes'],
  ...(row.estimated_duration_minutes === null ? {} : { estimatedDurationMinutes: row.estimated_duration_minutes }),
  createdAt: row.created_at, updatedAt: row.updated_at,
});

export const mapPlannedInsertValues = (
  input: NewPlannedExperience,
  userId: string,
): PlannedInsertValues => ({
  id: input.id, user_id: userId, recommendation_id: input.recommendationId ?? null,
  external_place_id: input.externalPlaceId, provider: input.provider, place_name: input.placeName,
  candidate_kind: input.candidateKind, ends_at: input.endsAt ?? null, time_zone: input.timeZone ?? null,
  description: input.description ?? null, source_url: input.sourceUrl ?? null, source_name: input.sourceName ?? null, source_type: input.sourceType ?? null, address: input.address ?? null,
  latitude: input.latitude ?? null, longitude: input.longitude ?? null, category: input.category ?? null,
  planned_for: input.plannedFor, status: input.status, calendar_event_id: input.calendarEventId ?? null,
  notification_id: input.notificationId ?? null, reminder_offset_minutes: input.reminderOffsetMinutes,
  estimated_duration_minutes: input.estimatedDurationMinutes ?? null,
});

export const upsertPlannedExperience = async (
  input: NewPlannedExperience,
  userId: string,
  gateway: Pick<PlannedPersistenceGateway, 'upsert'>,
): Promise<{ data: PlannedExperience | null; error: unknown }> => {
  try {
    const { data, error } = await gateway.upsert(mapPlannedInsertValues(input, userId));
    return error || !data ? { data: null, error } : { data: mapPlannedRow(data), error: null };
  } catch (error) { return { data: null, error }; }
};

export const listUpcomingPlannedExperiences = async (
  userId: string,
  now: Date,
  gateway: Pick<PlannedPersistenceGateway, 'listUpcoming'>,
): Promise<{ data: PlannedExperience[] | null; error: unknown }> => {
  try {
    const { data, error } = await gateway.listUpcoming(userId, now.toISOString());
    return error ? { data: null, error } : { data: (data ?? []).map(mapPlannedRow), error: null };
  } catch (error) { return { data: null, error }; }
};
