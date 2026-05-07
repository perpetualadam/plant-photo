import { StatusBar } from 'expo-status-bar';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';

const LEGAL = `
Identification outputs are probabilistic. Many edible plants and mushrooms have deadly look-alikes; insects may be venomous, stinging, or protected species.

Do not consume wild plants or mushrooms based on this app alone. Do not capture or provoke unknown insects or arachnids for identification.

Pet toxicity information may be incomplete or incorrect. This is not veterinary advice. If an animal may have ingested a toxic plant or mushroom, or shows a severe reaction to a sting or bite, contact your veterinarian or a pet poison hotline immediately.

Commercial and survival uses mentioned in third-party text (e.g. Wikipedia) are for education only and may omit risks, regulations, or contraindications.

You are responsible for how you use this information. The authors disclaim liability for poisoning, allergy, misidentification, or any harm arising from use of the app.
`.trim();

export default function ModalScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const text = isDark ? '#e8e8e8' : '#1b1b1b';
  const bg = isDark ? '#0d0d0d' : '#ecf4ef';

  return (
    <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={[styles.container, wide && styles.wide]}>
      <Text style={[styles.title, { color: text }]}>Safety & legal</Text>
      <Text style={[styles.body, { color: text }]}>{LEGAL}</Text>
      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 22, paddingBottom: 48 },
  wide: { maxWidth: 640, alignSelf: 'center', width: '100%' },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 16 },
  body: { fontSize: 15, lineHeight: 24 },
});
