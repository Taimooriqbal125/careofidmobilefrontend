import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/AppLayout';

const filters = [
  ['status', 'Status', [['all', 'Any status'], ['active', 'Active'], ['inactive', 'Inactive']]],
  ['type', 'Account type', [['all', 'Any account type'], ['normal', 'Registered user'], ['placeholder', 'Administrative placeholder']]],
  ['visibility', 'Visibility', [['all', 'Any visibility'], ['public', 'Publicly visible'], ['hidden', 'Hidden/deactivated']]],
];

export function AdminSelect({ label, options, open, setOpen, valueSelected, onChange }) {
  const expanded = open;
  const selected = options.find(([value]) => value === valueSelected)[1];
  return (
    <View>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected }}
        accessibilityState={{ expanded }}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(!expanded);
        }}
        style={styles.select}
      >
        <Text style={styles.text}>{selected}</Text>
        <View style={[styles.chevron, expanded && styles.up]} />
      </Pressable>
      {expanded && (
        <View style={styles.menu}>
          {options.map(([value, title]) => {
            const checked = valueSelected === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: checked }}
                onPress={() => {
                  onChange(value);
                  setOpen(false);
                }}
                style={[styles.option, checked && styles.selected]}
              >
                <Text style={[styles.text, checked && styles.selectedText]}>{title}</Text>
                {checked && <View style={styles.tick} />}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

export function AdminCoidFilters({ draft, setDraft, open, setOpen, apply, clear }) {
  return (
    <View style={styles.filters}>
      <Text style={styles.heading}>Filter results</Text>
      {filters.map(([key, label, options]) => {
        return (
          <AdminSelect key={key} label={label} options={options} open={open === key}
            setOpen={(show) => setOpen(show ? key : null)} valueSelected={draft[key]}
            onChange={(value) => setDraft({ ...draft, [key]: value })} />
        );
      })}
      <View style={styles.actions}>
        <PrimaryButton label="Apply filters" onPress={apply} style={styles.apply} />
        <Text accessibilityRole="link" onPress={clear} style={styles.clear}>Clear filters</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { marginTop: 14, gap: 8 },
  heading: { color: '#142334', fontSize: 14, lineHeight: 18, fontWeight: '700' },
  select: { flexDirection: 'row', alignItems: 'center', height: 44, backgroundColor: '#fff', paddingHorizontal: 10, borderWidth: 1, borderColor: '#8395AA', borderRadius: 8 },
  text: { flex: 1, color: '#142334', fontSize: 14 },
  chevron: { width: 8, height: 8, marginRight: 3, borderColor: '#142334', borderBottomWidth: 1.5, borderRightWidth: 1.5, transform: [{ rotate: '45deg' }] },
  up: { transform: [{ rotate: '225deg' }] },
  menu: { marginTop: 3, borderWidth: 1, borderColor: '#D0D1D8', backgroundColor: '#fff', borderRadius: 6, shadowColor: '#142334', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 5, elevation: 3 },
  option: { minHeight: 39, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  selected: { backgroundColor: '#E8F0FE', borderRadius: 5 },
  selectedText: { color: '#005A9C', fontWeight: '700' },
  tick: { width: 12, height: 7, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: '#0866D9', transform: [{ rotate: '-45deg' }] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  apply: { minWidth: 102 },
  clear: { color: '#005A9C', fontSize: 13, textDecorationLine: 'underline' },
});
