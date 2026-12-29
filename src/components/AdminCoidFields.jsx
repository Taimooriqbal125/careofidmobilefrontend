import { StyleSheet, Text, View } from 'react-native';
import { PublicInput } from '@/components/AppLayout';

export function Label({ children, optional }) {
  return <Text style={s.label}>{children}{optional && <Text style={s.help}> (optional)</Text>}</Text>;
}

export function Field({ label, optional, hint, multiline, style, ...props }) {
  return (
    <View style={s.field}>
      <Label optional={optional}>{label}</Label>
      <PublicInput accessibilityLabel={label} autoCorrect={false} autoCapitalize="none" placeholderTextColor="#7A8797"
        multiline={multiline} style={[multiline && s.area, style]} {...props} />
      {!!hint && <Text style={s.help}>{hint}</Text>}
    </View>
  );
}

function destinationPlaceholder(slug, label, initial) {
  if (slug === 'linkedin') return 'in/username or company/company-name';
  if (!initial) return undefined;
  if (slug.startsWith('website-')) return 'https://example.com/complete-address';
  if (slug === 'youtube') return 'Enter YouTube channel handle';
  return `Enter ${label} username`;
}

export function DestinationFields({ fields, values, setValues, editable, initial = false }) {
  return fields.map(({ slug, label, value, providerId }) => (
    <Field key={slug} label={label} value={values[slug] ?? value}
      editable={editable && !!providerId}
      onChangeText={(text) => setValues((previous) => ({ ...previous, [slug]: text }))}
      placeholder={destinationPlaceholder(slug, label, initial)}
      hint={slug === 'linkedin' ? 'Use in/username or company/company-name.' : undefined} />
  ));
}

const s = StyleSheet.create({
  field: { marginTop: 14, gap: 5 },
  label: { color: '#142334', fontSize: 14, lineHeight: 18, fontWeight: '700' },
  help: { color: '#52647A', fontSize: 12, lineHeight: 16, fontWeight: '400' },
  area: { height: 96, textAlignVertical: 'top', paddingTop: 9 },
});
