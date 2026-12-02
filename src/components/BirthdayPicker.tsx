import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/theme/AppTheme';

function parseBirthday(value: string, fallback: Date): Date {
  const parsed = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
  if (!parsed) return new Date(fallback);
  const date = new Date(Number(parsed[1]), Number(parsed[2]) - 1, Number(parsed[3]));
  return Number.isNaN(date.getTime()) ? new Date(fallback) : date;
}

function formatBirthday(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const years = Array.from({ length: 126 }, (_, index) => new Date().getFullYear() - index);

export default function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { colors } = useAppTheme();
  const today = useMemo(() => new Date(), []);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => parseBirthday(value, today));
  const daysInMonth = new Date(draft.getFullYear(), draft.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1);

  function openPicker() {
    setDraft(parseBirthday(value, today));
    setOpen(true);
  }

  function updateDate(year: number, month: number, day: number) {
    const nextDay = Math.min(day, new Date(year, month + 1, 0).getDate());
    const next = new Date(year, month, nextDay);
    if (next > today) return;
    setDraft(next);
  }

  function save() {
    onChange(formatBirthday(draft > today ? today : draft));
    setOpen(false);
  }

  return (
    <>
      <Pressable style={[styles.field, { backgroundColor: colors.input, borderColor: colors.border }]} onPress={openPicker} accessibilityRole="button" accessibilityLabel="Choose birthday">
        <Text style={[styles.fieldText, { color: colors.text }]}>{value || 'Select your birthday'}</Text>
        <Text style={[styles.chevron, { color: colors.mutedText }]}>⌄</Text>
      </Pressable>
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.card, { backgroundColor: colors.background }]} accessibilityViewIsModal>
            <View style={styles.modalHeader}>
              <Text style={[styles.title, { color: colors.text }]}>Choose your birthday</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close birthday picker">
                <Text style={[styles.close, { color: colors.text }]}>×</Text>
              </Pressable>
            </View>
            <Text style={[styles.selectedDate, { color: colors.primary }]}>{monthNames[draft.getMonth()]} {draft.getDate()}, {draft.getFullYear()}</Text>
            <View style={styles.pickerRow}>
              <View style={styles.column}>
                <Text style={[styles.columnLabel, { color: colors.mutedText }]}>Month</Text>
                <ScrollView style={styles.list} showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
                  {monthNames.map((month, index) => <Pressable key={month} style={[styles.option, draft.getMonth() === index && { backgroundColor: colors.iconBackground }]} onPress={() => updateDate(draft.getFullYear(), index, draft.getDate())}>
                    <Text style={[styles.optionText, { color: colors.text }, draft.getMonth() === index && { color: colors.primary, fontWeight: '700' }]}>{month.slice(0, 3)}</Text>
                  </Pressable>)}
                </ScrollView>
              </View>
              <View style={styles.column}>
                <Text style={[styles.columnLabel, { color: colors.mutedText }]}>Day</Text>
                <ScrollView style={styles.list} showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
                  {days.map(day => <Pressable key={day} style={[styles.option, draft.getDate() === day && { backgroundColor: colors.iconBackground }]} onPress={() => updateDate(draft.getFullYear(), draft.getMonth(), day)}>
                    <Text style={[styles.optionText, { color: colors.text }, draft.getDate() === day && { color: colors.primary, fontWeight: '700' }]}>{day}</Text>
                  </Pressable>)}
                </ScrollView>
              </View>
              <View style={styles.column}>
                <Text style={[styles.columnLabel, { color: colors.mutedText }]}>Year</Text>
                <ScrollView style={styles.list} showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
                  {years.map(year => <Pressable key={year} style={[styles.option, draft.getFullYear() === year && { backgroundColor: colors.iconBackground }]} onPress={() => updateDate(year, draft.getMonth(), draft.getDate())}>
                    <Text style={[styles.optionText, { color: colors.text }, draft.getFullYear() === year && { color: colors.primary, fontWeight: '700' }]}>{year}</Text>
                  </Pressable>)}
                </ScrollView>
              </View>
            </View>
            <Text style={[styles.helper, { color: colors.mutedText }]}>Future dates are unavailable.</Text>
            <Pressable style={[styles.doneButton, { backgroundColor: colors.primary }]} onPress={save} accessibilityRole="button">
              <Text style={styles.doneText}>Use this date</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: { width: '100%', minHeight: 52, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fieldText: { fontSize: 17 },
  chevron: { fontSize: 24, lineHeight: 22 },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.42)' },
  card: { width: '100%', maxWidth: 380, borderRadius: 24, padding: 18 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, fontWeight: '700' },
  close: { fontSize: 30, lineHeight: 30, fontWeight: '300' },
  selectedDate: { fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 14, marginBottom: 12 },
  pickerRow: { flexDirection: 'row', gap: 8 },
  column: { flex: 1, minWidth: 0 },
  columnLabel: { fontSize: 12, textAlign: 'center', marginBottom: 5 },
  list: { height: 190, borderRadius: 12, backgroundColor: 'rgba(127,127,127,0.08)' },
  listContent: { padding: 5 },
  option: { minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  optionText: { fontSize: 15 },
  helper: { fontSize: 12, textAlign: 'center', marginTop: 10 },
  doneButton: { minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  doneText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
