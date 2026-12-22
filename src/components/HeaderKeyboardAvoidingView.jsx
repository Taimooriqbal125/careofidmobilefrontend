import { useHeaderHeight } from 'expo-router/react-navigation';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

export function HeaderKeyboardAvoidingView({ children }) {
  const headerHeight = useHeaderHeight();
  return <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>{children}</KeyboardAvoidingView>;
}
const styles = StyleSheet.create({ flex: { flex: 1 } });
