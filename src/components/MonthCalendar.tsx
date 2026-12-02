import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CalendarEvent } from '@/types/calendar';
import { calendarBarTime, calendarDay, calendarEventRange, calendarMonth, calendarWeeks } from '@/utils/calendar';
import { useAppTheme } from '@/theme/AppTheme';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function MonthCalendar({ month, events, today, selectedDay, onSelectDay, onEventPress }: {
  month: number; events: CalendarEvent[]; today: number; selectedDay: number;
  onSelectDay: (day: number) => void; onEventPress: (event: CalendarEvent) => void;
}) {
  const { colors: themeColors } = useAppTheme();
  const colors = { ...themeColors, background: '#F7F6F2', surface: '#FFFFFF', surfaceMuted: '#E9EBF3', text: '#262D42', mutedText: '#777D8C', border: '#EEEEEE', iconBackground: '#E9EBF3', input: '#F0F1F5', primary: '#465FA5', primaryForeground: '#FFFFFF', danger: '#C94B55', logoTint: '#262D42' };
  const styles = createStyles(colors);
  const weeks = useMemo(() => calendarWeeks(month, events), [month, events]);
  return (
    <View style={styles.calendar}>
      <View style={styles.weekdays}>{WEEKDAYS.map(day => <Text key={day} style={styles.weekday}>{day}</Text>)}</View>
      {weeks.map(week => (
        <View key={week.days[0]} style={[styles.week, { height: Math.max(100, 38 + week.lanes * 40) }]}>
          <View style={styles.dayColumns}>
            {week.days.map(day => {
              const isToday = calendarDay(today) === day;
              const isSelected = day === selectedDay;
              return (
                <Pressable key={day} style={[styles.dayCell, isSelected && styles.selectedDay]} onPress={() => onSelectDay(day)} accessibilityRole="button"
                  accessibilityLabel={new Date(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                  accessibilityState={{ selected: isSelected }}>
                  <View style={[styles.dayNumber, isToday && styles.today]}>
                    <Text style={[styles.dayText, calendarMonth(day) !== month && styles.outsideMonth, isToday && styles.todayText]}>{new Date(day).getDate()}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {week.segments.map(segment => (
            <View key={segment.event.id} style={[styles.segment, { top: 34 + segment.lane * 40,
              left: `${segment.startColumn * 100 / 7}%`, width: `${(segment.endColumn - segment.startColumn + 1) * 100 / 7}%` }]}>
              <Pressable style={[styles.bar, { backgroundColor: segment.event.color,
                borderTopLeftRadius: segment.continuesBefore ? 3 : 12, borderBottomLeftRadius: segment.continuesBefore ? 3 : 12,
                borderTopRightRadius: segment.continuesAfter ? 3 : 12, borderBottomRightRadius: segment.continuesAfter ? 3 : 12 }]}
                onPress={() => onEventPress(segment.event)} accessibilityRole="button" accessibilityLabel={`${segment.event.title}, ${calendarEventRange(segment.event)}`}>
                <Text style={styles.eventTitle} numberOfLines={1}>{segment.event.title}</Text>
                <Text style={styles.eventTime} numberOfLines={1}>{calendarBarTime(segment.event)}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useAppTheme>['colors']) { return StyleSheet.create({
  calendar: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
  weekdays: { flexDirection: 'row', paddingVertical: 12, backgroundColor: colors.surfaceMuted },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600', color: colors.mutedText },
  week: { borderTopWidth: 1, borderTopColor: colors.border },
  dayColumns: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  dayCell: { flex: 1, alignItems: 'center', paddingTop: 4, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.border },
  selectedDay: { backgroundColor: colors.iconBackground },
  dayNumber: { width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  today: { backgroundColor: colors.primary }, dayText: { fontSize: 12, color: colors.text, fontWeight: '500' },
  outsideMonth: { color: colors.mutedText }, todayText: { color: colors.primary === '#FFFFFF' ? '#262D42' : '#FFFFFF' },
  segment: { position: 'absolute', paddingHorizontal: 2 },
  bar: { height: 36, justifyContent: 'center', paddingHorizontal: 5, gap: 1, overflow: 'hidden' },
  eventTitle: { fontSize: 10, fontWeight: '600', color: colors.text }, eventTime: { fontSize: 8, color: colors.mutedText },
}); }
