import { Pressable, StyleSheet, Text } from 'react-native';

export function AppButton({ label, onPress, secondary = false, disabled = false }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, secondary && styles.secondary, (pressed || disabled) && styles.dimmed]}>
      <Text style={[styles.label, secondary && styles.secondaryLabel]}>{label}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: { backgroundColor: '#146c73', paddingHorizontal: 20, paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  secondary: { backgroundColor: '#e6efed' },
  label: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryLabel: { color: '#146c73' },
  dimmed: { opacity: 0.6 },
});
