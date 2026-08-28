import type { DataServiceResult } from '@/src/services/supabase/service';
import {
  dataFailure,
  dataSuccess,
  getAuthenticatedContext,
  noAuthenticatedUser,
  withRequestTimeout,
} from '@/src/services/supabase/service';
import type { NewPlannedExperience, PlannedExperience } from './types';
import {
  listUpcomingPlannedExperiences,
  mapPlannedRow,
  upsertPlannedExperience,
  type PlannedRow,
} from './plannedPersistenceCore';

const selectFields = 'id, user_id, recommendation_id, external_place_id, provider, candidate_kind, place_name, description, source_url, source_name, source_type, address, latitude, longitude, category, planned_for, time_zone, ends_at, status, calendar_event_id, notification_id, reminder_offset_minutes, estimated_duration_minutes, created_at, updated_at';

export const createMyPlannedExperience = async (
  input: NewPlannedExperience,
  expectedUserId?: string,
): Promise<DataServiceResult<PlannedExperience>> => {
  const context = await getAuthenticatedContext();
  if (!context) return noAuthenticatedUser();
  if (expectedUserId && context.user.id !== expectedUserId) return noAuthenticatedUser();
  const result = await upsertPlannedExperience(input, context.user.id, {
    upsert: async (values) => {
      const result = await withRequestTimeout(
        context.client.from('planned_experiences').upsert(values, { onConflict: 'id' }).select(selectFields).single(),
        'create-plan',
      );
      return { data: result.data as PlannedRow | null, error: result.error };
    },
  });
  if (result.error || !result.data) return dataFailure('create-plan', result.error, "We couldn't save this plan to your account yet.");
  return dataSuccess(result.data);
};

export const getMyPlannedExperiences = async (now = new Date()): Promise<DataServiceResult<PlannedExperience[]>> => {
  const context = await getAuthenticatedContext();
  if (!context) return noAuthenticatedUser();
  const result = await listUpcomingPlannedExperiences(context.user.id, now, {
    listUpcoming: async (userId, nowIso) => {
      const result = await withRequestTimeout(
        context.client.from('planned_experiences').select(selectFields)
          .eq('user_id', userId)
          .eq('status', 'planned')
          .gte('planned_for', nowIso)
          .order('planned_for', { ascending: true })
          .limit(100),
        'get-plans',
      );
      return { data: result.data as PlannedRow[] | null, error: result.error };
    },
  });
  if (result.error || !result.data) return dataFailure('get-plans', result.error, "We couldn't load your plans right now.");
  return dataSuccess(result.data);
};

export const updateMyPlannedExperience = async (
  id: string,
  updates: Partial<Pick<PlannedExperience, 'status' | 'calendarEventId' | 'notificationId' | 'reminderOffsetMinutes' | 'plannedFor'>>,
): Promise<DataServiceResult<PlannedExperience>> => {
  const context = await getAuthenticatedContext();
  if (!context) return noAuthenticatedUser();
  const values = {
    ...(updates.status ? { status: updates.status } : {}),
    ...('calendarEventId' in updates ? { calendar_event_id: updates.calendarEventId ?? null } : {}),
    ...('notificationId' in updates ? { notification_id: updates.notificationId ?? null } : {}),
    ...('reminderOffsetMinutes' in updates ? { reminder_offset_minutes: updates.reminderOffsetMinutes } : {}),
    ...(updates.plannedFor ? { planned_for: updates.plannedFor } : {}),
  };
  try {
    const { data, error } = await withRequestTimeout(
      context.client.from('planned_experiences').update(values).eq('id', id).eq('user_id', context.user.id).select(selectFields).single(), 'update-plan');
    if (error) return dataFailure('update-plan', error, "We couldn't update this plan right now.");
    return dataSuccess(mapPlannedRow(data as PlannedRow));
  } catch (error) { return dataFailure('update-plan', error, "We couldn't update this plan right now."); }
};
