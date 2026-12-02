import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
  const [open, setOpen] = useState(false);
  const selected = parseBirthday(value);
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return (
    <>
      <Pressable style={[styles.container, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Choose birthday">
        <Text style={[styles.value, { color: colors.text }]}>{value || 'Select your birthday'}</Text>
      </Pressable>
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.card, { backgroundColor: colors.background }]} accessibilityViewIsModal>
            <Text style={[styles.title, { color: colors.text }]}>Choose your birthday</Text>
            <DateTimePicker
              style={styles.picker}
              value={selected > today ? today : selected}
              maximumDate={today}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'spinner'}
              presentation="inline"
              themeVariant={colors.background === '#151825' ? 'dark' : 'light'}
              accentColor={colors.primary}
              onValueChange={(_event, next) => onChange(formatBirthday(next > today ? today : next))}
            />
            <Pressable style={[styles.doneButton, { backgroundColor: colors.primary }]} onPress={() => setOpen(false)} accessibilityRole="button">
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', minHeight: 52, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, justifyContent: 'center' },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.42)' },
  card: { width: '100%', maxWidth: 380, borderRadius: 24, padding: 16, overflow: 'hidden' },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: 10 },
  picker: { width: '100%' },
  doneButton: { minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  doneText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  value: { fontSize: 17 },
});
