import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/theme/AppTheme';

function parseBirthday(value: string): Date {
  const parsed = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
  if (!parsed) return new Date(2000, 0, 1);
  const date = new Date(Number(parsed[1]), Number(parsed[2]) - 1, Number(parsed[3]));
  return Number.isNaN(date.getTime()) ? new Date(2000, 0, 1) : date;
}

function formatBirthday(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { colors } = useAppTheme();
  const selected = parseBirthday(value);
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return (
    <View style={[styles.container, { width: '100%', overflow: 'hidden' }]}>
      <Text style={[styles.value, { color: colors.text }]}>{value || 'Select your birthday'}</Text>
      <DateTimePicker
        style={styles.picker}
        value={selected}
        maximumDate={today}
        mode="date"
        // iOS ignores presentation="dialog" and renders spinner inline. The
        // compact control keeps the birthday field inside the profile modal
        // and opens the date calendar separately when tapped.
        display={Platform.OS === 'ios' ? 'compact' : 'default'}
        presentation="dialog"
        themeVariant={colors.background === '#151825' ? 'dark' : 'light'}
        accentColor={colors.primary}
        onValueChange={(_event, next) => onChange(formatBirthday(next > today ? today : next))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 52, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center', gap: 3 },
  picker: { maxWidth: '100%' },
  value: { fontSize: 17 },
});
