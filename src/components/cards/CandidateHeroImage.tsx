import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { resolveGooglePlacePhoto } from '@/src/features/discovery/placePhotoService';
import { isSafeSourceUrl } from '@/src/utils/safeSourceUrl';
import { colors, radius, spacing, typography } from '@/src/theme';
import type { DiscoveryCandidate } from '@/src/types/place';

type HeroState = 'loading' | 'ready' | 'fallback';

export function CandidateHeroImage({
  candidate,
  showProviderAttribution = true,
}: {
  candidate: DiscoveryCandidate;
  showProviderAttribution?: boolean;
}) {
  const googleResource = candidate.provider === 'google_places'
    ? candidate.placePhoto?.resourceName
    : undefined;
  const directImage = candidate.provider === 'ticketmaster' && isSafeSourceUrl(candidate.imageUrl)
    ? candidate.imageUrl
    : undefined;
  const candidateIdentity = `${candidate.provider}:${candidate.providerId}`;
  const [imageUrl, setImageUrl] = useState<string | undefined>(directImage);
  const [state, setState] = useState<HeroState>(directImage ? 'ready' : googleResource ? 'loading' : 'fallback');
  const requestedResource = useRef<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    setImageUrl(directImage);
    if (directImage) {
      setState('ready');
      return () => { active = false; };
    }
    if (!googleResource) {
      setState('fallback');
      return () => { active = false; };
    }
    const requestIdentity = `${candidateIdentity}:${googleResource}`;
    if (requestedResource.current === requestIdentity) return () => { active = false; };
    requestedResource.current = requestIdentity;
    setState('loading');
    void resolveGooglePlacePhoto(googleResource).then((resolved) => {
      if (!active) return;
      setImageUrl(resolved);
      setState(resolved ? 'ready' : 'fallback');
    });
    return () => { active = false; };
  }, [candidateIdentity, directImage, googleResource]);

  const attributions = state === 'ready' ? candidate.placePhoto?.authorAttributions ?? [] : [];
  return (
    <View style={styles.wrapper}>
      <View style={styles.media}>
        {state === 'ready' && imageUrl ? (
          <Image
            accessibilityLabel={`Provider photo of ${candidate.name}`}
            onError={() => setState('fallback')}
            resizeMode="cover"
            source={{ uri: imageUrl }}
            style={styles.image}
          />
        ) : (
          <View accessibilityLabel={`No provider photo available for ${candidate.name}`} style={styles.fallback}>
            {state === 'loading'
              ? <ActivityIndicator color={colors.blueDark} />
              : <Ionicons name="sparkles" size={27} color={colors.coral} />}
            <Text style={styles.fallbackText}>{state === 'loading' ? 'Loading provider photo' : 'A SponSays pick'}</Text>
          </View>
        )}
      </View>
      {candidate.provider === 'google_places' && showProviderAttribution ? (
        <Text accessibilityLabel="Provided by Google Maps" style={styles.googleMapsAttribution}>Google Maps</Text>
      ) : null}
      {attributions.length ? (
        <View accessibilityLabel="Google photo attribution" style={styles.attributions}>
          <Text style={styles.attributionLead}>Photo by </Text>
          {attributions.map((attribution, index) => (
            <View key={`${attribution.displayName}-${index}`} style={styles.author}>
              {attribution.photoUri ? <Image accessibilityLabel={`${attribution.displayName} profile photo`} source={{ uri: attribution.photoUri }} style={styles.avatar} /> : null}
              {attribution.uri ? (
                <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(attribution.uri!)}>
                  <Text style={styles.attributionLink}>{attribution.displayName}{index < attributions.length - 1 ? ', ' : ''}</Text>
                </Pressable>
              ) : <Text style={styles.attributionLead}>{attribution.displayName}{index < attributions.length - 1 ? ', ' : ''}</Text>}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xxs },
  media: { aspectRatio: 16 / 9, width: '100%', overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.blueSoft },
  image: { width: '100%', height: '100%' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.creamDeep },
  fallbackText: { ...typography.caption, color: colors.charcoalSoft },
  googleMapsAttribution: {
    ...typography.providerAttribution,
    color: colors.charcoalMuted,
  },
  attributions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  author: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  avatar: { width: 16, height: 16, borderRadius: radius.pill },
  attributionLead: { ...typography.caption, color: colors.charcoalMuted, fontSize: 10 },
  attributionLink: { ...typography.caption, color: colors.blueDark, fontSize: 10, textDecorationLine: 'underline' },
});
