import { useColorScheme } from '@/components/useColorScheme';
import { BFF_BASE_URL } from '@/constants/config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { identifySpecies, type IdentifyKind } from '@plant-photo/api';

const STORAGE_KEY = (id: string) => `plant-photo:result:${id}`;

export default function IdentifyScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const [kind, setKind] = useState<IdentifyKind>('plant');
  const [base64, setBase64] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const accent = isDark ? '#74c69d' : '#2d6a4f';
  const surface = isDark ? '#1a1a1a' : '#f8fffa';
  const text = isDark ? '#e8e8e8' : '#1b1b1b';

  async function pickImage() {
    setErr(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErr('Photo library permission is required.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.75,
      base64: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (a.base64) {
      const m = a.mimeType || 'image/jpeg';
      setBase64(`data:${m};base64,${a.base64}`);
    }
  }

  async function runIdentify() {
    if (!base64) {
      setErr('Choose a photo first.');
      return;
    }
    setBusy(true);
    setErr(null);
    const result = await identifySpecies(BFF_BASE_URL, { kind, imageBase64: base64 });
    setBusy(false);
    if (!result.ok) {
      setErr(result.message);
      return;
    }
    const id = Date.now().toString();
    await AsyncStorage.setItem(STORAGE_KEY(id), JSON.stringify(result.data));
    router.push(`/result?id=${id}`);
  }

  const Shell = reduced ? View : MotiView;
  const animProps = reduced
    ? {}
    : {
        from: { opacity: 0, translateY: 8 },
        animate: { opacity: 1, translateY: 0 },
        transition: { type: 'timing' as const, duration: 320 },
      };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.scroll,
        wide && styles.scrollWide,
        { backgroundColor: isDark ? '#0d0d0d' : '#ecf4ef' },
      ]}>
      <Shell style={[styles.card, { backgroundColor: surface, maxWidth: wide ? 560 : undefined }]} {...animProps}>
        <Text style={[styles.title, { color: text }]}>Identify</Text>
        <Text style={[styles.sub, { color: text, opacity: 0.75 }]}>
          Plant (Pl@ntNet), mushroom & insect (Kindwise) · Always verify — especially before eating or handling live
          specimens.
        </Text>

        <Text style={[styles.label, { color: text }]}>Subject</Text>
        <View style={[styles.kindRow, { flexWrap: 'wrap' }]}>
          {(['plant', 'mushroom', 'insect'] as const).map((k) => {
            const on = kind === k;
            const label = k === 'plant' ? 'Plant' : k === 'mushroom' ? 'Mushroom' : 'Insect';
            return (
              <Pressable
                key={k}
                onPress={() => setKind(k)}
                style={[
                  styles.kindChip,
                  { borderColor: accent },
                  on && { backgroundColor: accent },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}>
                <Text style={[styles.kindText, { color: on ? '#fff' : accent }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={pickImage}
          style={[styles.primaryBtn, { backgroundColor: accent }]}
          accessibilityRole="button">
          <Text style={styles.primaryBtnText}>Choose photo</Text>
        </Pressable>

        {base64 ? (
          <Image
            accessibilityLabel="Selected specimen"
            source={{ uri: base64 }}
            style={[styles.preview, { width: wide ? 400 : width - 72 }]}
          />
        ) : null}

        <Pressable
          onPress={runIdentify}
          disabled={busy || !base64}
          style={[
            styles.primaryBtn,
            { backgroundColor: busy || !base64 ? '#888' : '#1b4332', marginTop: 12 },
          ]}
          accessibilityRole="button">
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryBtnText}>Identify</Text>
          )}
        </Pressable>

        {err ? <Text style={styles.error}>{err}</Text> : null}

        <Text style={[styles.hint, { color: text }]}>
          BFF: {BFF_BASE_URL}
          {Platform.OS === 'web' ? ' · If CORS fails, run BFF on same host or allow *.' : ''}
        </Text>
      </Shell>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 48, flexGrow: 1, alignItems: 'center' },
  scrollWide: { paddingVertical: 32 },
  card: {
    borderRadius: 16,
    padding: 20,
    width: '100%',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  title: { fontSize: 26, fontWeight: '700', marginBottom: 6 },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  kindRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  kindChip: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 2,
  },
  kindText: { fontWeight: '600' },
  primaryBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  preview: {
    marginTop: 16,
    height: 220,
    borderRadius: 12,
    alignSelf: 'center',
    resizeMode: 'cover',
  },
  error: { color: '#c1121f', marginTop: 12, fontWeight: '600' },
  hint: { marginTop: 16, fontSize: 12, opacity: 0.6 },
});
