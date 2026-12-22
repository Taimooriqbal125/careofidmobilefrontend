import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

export function PasswordInput({ style, editable = true, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.container}>
      <TextInput {...props} editable={editable} secureTextEntry={!visible} style={[style, styles.input]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        accessibilityState={{ disabled: !editable }}
        disabled={!editable}
        onPress={() => setVisible((current) => !current)}
        style={styles.toggle}
      >
        <SymbolView
          name={visible ? { ios: 'eye', android: 'visibility', web: 'visibility' } : { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }}
          tintColor="#146c73"
          size={22}
        />
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { position: 'relative' },
  input: { paddingRight: 56 },
  toggle: { position: 'absolute', right: 4, top: 0, bottom: 0, width: 48, alignItems: 'center', justifyContent: 'center' },
});
