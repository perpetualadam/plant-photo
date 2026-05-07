import { useColorScheme } from '@/components/useColorScheme';
import type { IdentifyResponseBody } from '@plant-photo/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack, useLocalSearchParams } from 'expo-router';
import { MotiView } from 'moti';
import { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const storageKey = (id: string) => `plant-photo:result:${id}`;

type TabKey = 'taxonomy' | 'safety' | 'uses' | 'sources';

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const [data, setData] = useState<IdentifyResponseBody | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ok' | 'missing'>('loading');
  const [tab, setTab] = useState<TabKey>('taxonomy');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!id || typeof id !== 'string') {
        setLoadState('missing');
        return;
      }
      const raw = await AsyncStorage.getItem(storageKey(id));
      if (cancelled) return;
      if (!raw) {
        setLoadState('missing');
        return;
      }
      try {
        setData(JSON.parse(raw) as IdentifyResponseBody);
        setLoadState('ok');
      } catch {
        setData(null);
        setLoadState('missing');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const bg = isDark ? '#0d0d0d' : '#ecf4ef';
  const surface = isDark ? '#1a1a1a' : '#fff';
  const text = isDark ? '#e8e8e8' : '#1b1b1b';
  const accent = isDark ? '#74c69d' : '#2d6a4f';

  const top = data?.topSuggestion;
  const tabs = useMemo(
    () =>
      [
        { key: 'taxonomy' as const, label: 'Taxonomy' },
        { key: 'safety' as const, label: 'Safety' },
        { key: 'uses' as const, label: 'Uses & context' },
        { key: 'sources' as const, label: 'Sources' },
      ] satisfies { key: TabKey; label: string }[],
    []
  );

  const Shell = reduced ? View : MotiView;

  if (loadState !== 'ok' || !data) {
    return (
      <>
        <Stack.Screen options={{ title: 'Result' }} />
        <View style={[styles.center, { backgroundColor: bg }]}>
          <Text style={{ color: text }}>
            {loadState === 'loading' ? 'Loading…' : 'Could not load this result.'}
          </Text>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: top?.scientificName ?? 'Identification',
        }}
      />
      <ScrollView
        style={{ backgroundColor: bg }}
        contentContainerStyle={[styles.body, wide && styles.bodyWide]}>
        <View style={[styles.hero, { backgroundColor: surface }]}>
          {data.cacheHit ? (
            <Text style={[styles.cachePill, { color: accent }]}>Cached result (same image)</Text>
          ) : null}
          <Text style={[styles.prob, { color: text }]}>
            Subject:{' '}
            <Text style={{ fontWeight: '800', textTransform: 'capitalize' }}>{data.kind}</Text>
          </Text>
          <Text style={[styles.prob, { color: text, marginTop: 4 }]}>
            Best match probability:{' '}
            <Text style={{ fontWeight: '800' }}>{((top?.probability ?? 0) * 100).toFixed(1)}%</Text>
          </Text>
          {typeof data.isPlant === 'number' ? (
            <Text style={[styles.meta, { color: text }]}>
              Likelihood image is a plant: {(data.isPlant * 100).toFixed(0)}%
            </Text>
          ) : null}
          {data.modelVersion ? (
            <Text style={[styles.meta, { color: text, opacity: 0.7 }]}>Model: {data.modelVersion}</Text>
          ) : null}
        </View>

        <View style={styles.tabBar}>
          {tabs.map((t) => {
            const on = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[styles.tab, on && { borderBottomColor: accent }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}>
                <Text style={{ color: on ? accent : text, fontWeight: on ? '700' : '500', fontSize: 13 }}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Shell
          key={tab}
          style={[styles.panel, { backgroundColor: surface }]}
          {...(reduced
            ? {}
            : {
                from: { opacity: 0.92 },
                animate: { opacity: 1 },
                transition: { type: 'timing' as const, duration: 220 },
              })}
        >
          {tab === 'taxonomy' && (
            <>
              {top ? (
                <>
                  <Text style={[styles.h2, { color: text }]}>{top.scientificName}</Text>
                  {top.commonNames?.length ? (
                    <Text style={[styles.p, { color: text }]}>Also called: {top.commonNames.join(', ')}</Text>
                  ) : null}
                  {top.taxonomy ? (
                    <View style={styles.taxList}>
                      {Object.entries(top.taxonomy).map(([rank, name]) => (
                        <Text key={rank} style={[styles.taxRow, { color: text }]}>
                          <Text style={{ fontWeight: '700' }}>{rank}</Text>: {name}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </>
              ) : (
                <Text style={{ color: text }}>No suggestions returned.</Text>
              )}
              {data.alternatives.length > 0 ? (
                <>
                  <Text style={[styles.h3, { color: text, marginTop: 16 }]}>Other possibilities</Text>
                  {data.alternatives.map((alt) => (
                    <Text key={alt.scientificName} style={[styles.altLine, { color: text }]}>
                      {alt.scientificName} · {(alt.probability * 100).toFixed(1)}%
                    </Text>
                  ))}
                </>
              ) : null}
            </>
          )}

          {tab === 'safety' && (
            <>
              <Text style={[styles.warn, { borderColor: '#e85d04', color: text }]}>
                {data.disclaimers.join('\n\n')}
              </Text>
              <Text style={[styles.h3, { color: text }]}>Pet safety</Text>
              <Text style={[styles.p, { color: text }]}>
                Status:{' '}
                <Text style={{ fontWeight: '800' }}>
                  {data.petSafety.toxicToPets === true
                    ? 'Flagged toxic (curated list or hints) — still verify.'
                    : data.petSafety.toxicToPets === false
                      ? 'Not on our small toxic list — still verify.'
                      : 'Unknown — do not assume safety.'}
                </Text>
              </Text>
              {data.petSafety.notes ? (
                <Text style={[styles.p, { color: text }]}>{data.petSafety.notes}</Text>
              ) : null}
              {data.petSafety.source?.url ? (
                <Text style={[styles.link, { color: accent }]} onPress={() => Linking.openURL(data.petSafety.source!.url!)}>
                  {data.petSafety.source.label}
                </Text>
              ) : null}
              <Text style={[styles.h3, { color: text, marginTop: 16 }]}>Survival / field checks</Text>
              {data.survivalChecklist.map((line, i) => (
                <Text key={i} style={[styles.bullet, { color: text }]}>
                  • {line}
                </Text>
              ))}
              {top?.edibility ? (
                <Text style={[styles.p, { color: text, marginTop: 12 }]}>
                  Kindwise edibility label: <Text style={{ fontWeight: '700' }}>{top.edibility}</Text>
                </Text>
              ) : null}
              {top?.plantToxicity ? (
                <Text style={[styles.p, { color: text }]}>
                  {data.kind === 'insect' ? 'Kindwise hazard note: ' : 'Toxicity / hazard note: '}
                  {top.plantToxicity}
                </Text>
              ) : null}
            </>
          )}

          {tab === 'uses' && (
            <>
              {data.enrichments
                .filter(
                  (e) =>
                    e.type === 'wikipedia' ||
                    e.type === 'kindwise' ||
                    e.type === 'inaturalist' ||
                    e.type === 'curated'
                )
                .map((e, i) => (
                  <View key={i} style={{ marginBottom: 14 }}>
                    <Text style={[styles.h3, { color: accent }]}>{e.attribution.label}</Text>
                    {e.excerpt ? <Text style={[styles.p, { color: text }]}>{e.excerpt}</Text> : null}
                    {e.rawUrl ? (
                      <Text style={[styles.link, { color: accent }]} onPress={() => Linking.openURL(e.rawUrl!)}>
                        Open link
                      </Text>
                    ) : null}
                  </View>
                ))}
            </>
          )}

          {tab === 'sources' && (
            <>
              {data.enrichments.map((e, i) => (
                <View key={i} style={{ marginBottom: 14 }}>
                  <Text style={[styles.h3, { color: text }]}>
                    [{e.type}] {e.attribution.label}
                  </Text>
                  {e.excerpt ? (
                    <Text style={[styles.p, { color: text, opacity: 0.85 }]}>{e.excerpt}</Text>
                  ) : null}
                  {e.attribution.url ? (
                    <Text style={[styles.link, { color: accent }]} onPress={() => Linking.openURL(e.attribution.url!)}>
                      {e.attribution.url}
                    </Text>
                  ) : null}
                </View>
              ))}
            </>
          )}
        </Shell>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  bodyWide: { paddingVertical: 24 },
  hero: {
    borderRadius: 14,
    padding: 16,
    width: '100%',
    maxWidth: 640,
  },
  cachePill: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  prob: { fontSize: 16 },
  meta: { fontSize: 12, marginTop: 4 },
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 12,
    marginBottom: 8,
    maxWidth: 640,
    width: '100%',
    justifyContent: 'center',
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  panel: {
    borderRadius: 14,
    padding: 16,
    width: '100%',
    maxWidth: 640,
    minHeight: 200,
  },
  h2: { fontSize: 22, fontWeight: '800', marginBottom: 8 },
  h3: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  p: { fontSize: 15, lineHeight: 22, marginBottom: 8 },
  taxList: { marginTop: 8 },
  taxRow: { fontSize: 14, marginBottom: 4 },
  altLine: { fontSize: 14, marginBottom: 4 },
  warn: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    fontSize: 13,
    lineHeight: 19,
  },
  bullet: { fontSize: 14, lineHeight: 20, marginBottom: 6 },
  link: { textDecorationLine: 'underline', marginTop: 4, fontSize: 14 },
});
