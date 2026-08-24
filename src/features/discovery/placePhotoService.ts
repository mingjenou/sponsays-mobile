import { supabase } from '@/src/services/supabase/client';
import { withRequestTimeout } from '@/src/services/supabase/service';
import { isGooglePhotoMediaUrl, isGooglePlacePhotoResourceName } from './placePhoto';

export const resolveGooglePlacePhoto = async (
  photoResourceName: string,
): Promise<string | undefined> => {
  if (!supabase || !isGooglePlacePhotoResourceName(photoResourceName)) return undefined;
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('resolve-place-photo', { body: { photoResourceName } }),
      'resolve-place-photo',
    );
    if (error || !data || typeof data !== 'object') return undefined;
    const imageUrl = (data as Record<string, unknown>).imageUrl;
    return isGooglePhotoMediaUrl(imageUrl) ? imageUrl : undefined;
  } catch {
    return undefined;
  }
};
