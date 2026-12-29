import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/AppLayout';

export function RecoveryCodes({ codes, onSaved }) {
  return <>
    <Text style={styles.title}>Save your recovery codes</Text>
    <Text style={styles.description}>These one-time codes are shown only now. Store them somewhere secure; they are not saved by this app.</Text>
    <View style={styles.codes}>{codes.map(code =>
      <Text selectable key={code} style={styles.code}>{code}</Text>
    )}</View>
    <PrimaryButton label="I've saved my codes" onPress={onSaved} />
  </>;
}

const styles = StyleSheet.create({
  title: { color: '#142334', fontSize: 22, fontWeight: '700', lineHeight: 27 },
  description: { color: '#142334', fontSize: 14, lineHeight: 19, marginTop: 10 },
  codes: { gap: 10, paddingVertical: 16 },
  code: { color: '#142334', fontSize: 18, fontWeight: '700', letterSpacing: 2, textAlign: 'center' },
});
