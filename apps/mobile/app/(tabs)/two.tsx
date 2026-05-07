import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { useColorScheme } from '@/components/useColorScheme';

export default function AboutTab() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const text = isDark ? '#e8e8e8' : '#1b1b1b';
  const bg = isDark ? '#0d0d0d' : '#ecf4ef';
  const accent = isDark ? '#74c69d' : '#2d6a4f';

  return (
    <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={[styles.wrap, wide && styles.wrapWide]}>
      <Text style={[styles.title, { color: text }]}>About</Text>
      <Text style={[styles.p, { color: text }]}>
        Plant Photo ID uses Pl@ntNet for plants and Kindwise (Mushroom.id and Insect.id) for fungi and insects, plus
        Wikipedia and iNaturalist for context. API keys stay on your backend — configure the Next.js BFF and point the app
        at it with{' '}
        <Text style={{ fontWeight: '700' }}>EXPO_PUBLIC_BFF_URL</Text>.
      </Text>
      <Text style={[styles.p, { color: text }]}>
        Pet safety uses a tiny curated list plus vendor hints; it is not complete veterinary guidance.
      </Text>
      <Link href="/modal" asChild>
        <Pressable style={[styles.btn, { backgroundColor: accent }]} accessibilityRole="button">
          <FontAwesome name="legal" size={18} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.btnText}>Safety & legal disclaimers</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 24, alignItems: 'center', paddingBottom: 48 },
  wrapWide: { paddingVertical: 36 },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 16, alignSelf: 'flex-start', maxWidth: 560, width: '100%' },
  p: { fontSize: 15, lineHeight: 22, marginBottom: 14, maxWidth: 560, width: '100%' },
  btn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    maxWidth: 560,
    width: '100%',
    justifyContent: 'center',
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
