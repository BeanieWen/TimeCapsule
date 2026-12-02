import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CalendarEventEditor from '@/components/CalendarEventEditor';
import MonthCalendar from '@/components/MonthCalendar';
import { useFocusedClock } from '@/hooks/use-focused-clock';
import { addGroupCalendarEvent, deleteGroupCalendarEvent, getGroupCalendar, updateGroupCalendarEvent } from '@/services/demo-api';
import type { CalendarEvent } from '@/types/calendar';
import { calendarDay, calendarEventRange, calendarMonth, upcomingCalendarEvents } from '@/utils/calendar';
import { useAppTheme } from '@/theme/AppTheme';

export default function GroupCalendarScreen() {
  const { colors } = useAppTheme();
  const { groupId, groupName } = useLocalSearchParams<{ groupId?: string; groupName?: string }>();
  const now = useFocusedClock();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [month, setMonth] = useState(() => calendarMonth(Date.now()));
  const [selectedDay, setSelectedDay] = useState(() => calendarDay(Date.now()));
  const [editing, setEditing] = useState<CalendarEvent | 'new' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!groupId) return;
    setLoading(true); setError('');
    try { setEvents(await getGroupCalendar(groupId)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load the group calendar.'); }
    finally { setLoading(false); }
  }, [groupId]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const upcoming = useMemo(() => upcomingCalendarEvents(events, now), [events, now]);
  function selectDay(day: number) { setSelectedDay(day); setMonth(calendarMonth(day)); }
  function showEvent(event: CalendarEvent) {
    Alert.alert(event.title, `${calendarEventRange(event)}${event.location ? `\n${event.location}` : ''}${event.note ? `\n\nNote\n${event.note}` : ''}`, [
      { text: 'Edit', onPress: () => setEditing(event) },
      { text: 'Delete', style: 'destructive', onPress: () => { Alert.alert('Delete event?', 'Remove this event for everyone in the group?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void (async () => { if (!groupId) return; await deleteGroupCalendarEvent(groupId, event.id); setEvents(current => current.filter(item => item.id !== event.id)); })().catch(() => Alert.alert('Unable to delete event', 'Please try again.')); } }]); } },
      { text: 'OK', style: 'cancel' },
    ]);
  }
  return <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['left', 'right', 'bottom']}>
    <View style={styles.header}><Pressable style={styles.back} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Return to group"><Ionicons name="arrow-back" size={27} color={colors.text} /></Pressable><View style={styles.headerTitle}><Text style={[styles.title, { color: colors.text }]}>{groupName || 'Group'} Calendar</Text><Text style={[styles.subtitle, { color: colors.mutedText }]}>Shared with group members</Text></View></View>
    {error && <Pressable onPress={() => { void load(); }}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable>}
    {loading ? <ActivityIndicator style={styles.loading} color={colors.primary} /> : <ScrollView contentContainerStyle={styles.content}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Upcoming events</Text>
      <ScrollView horizontal contentContainerStyle={styles.upcoming} showsHorizontalScrollIndicator={false}>{upcoming.length ? upcoming.map(event => <Pressable key={event.id} style={[styles.eventCard, { borderLeftColor: event.color, backgroundColor: colors.surface }]} onPress={() => showEvent(event)}><Text style={[styles.eventTitle, { color: colors.text }]} numberOfLines={2}>{event.title}</Text><Text style={[styles.eventDate, { color: colors.mutedText }]}>{calendarEventRange(event)}</Text></Pressable>) : <Text style={[styles.emptyText, { color: colors.mutedText }]}>No upcoming group events yet.</Text>}</ScrollView>
      <View style={styles.monthHeader}><Text style={[styles.monthTitle, { color: colors.text }]}>{new Date(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text><View style={styles.monthActions}><Pressable style={styles.navButton} onPress={() => selectDay(calendarMonth(month, -1))}><Ionicons name="chevron-back" size={20} color={colors.primary} /></Pressable><Pressable style={styles.navButton} onPress={() => selectDay(calendarMonth(month, 1))}><Ionicons name="chevron-forward" size={20} color={colors.primary} /></Pressable></View></View>
      <MonthCalendar month={month} events={events} today={now} selectedDay={selectedDay} onSelectDay={selectDay} onEventPress={showEvent} />
    </ScrollView>}
    <Pressable style={styles.addButton} onPress={() => setEditing('new')} accessibilityRole="button" accessibilityLabel="Add shared group event"><Ionicons name="add" size={30} color={colors.primaryForeground} /></Pressable>
    {editing && groupId && <CalendarEventEditor initialDay={selectedDay} initialEvent={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSave={async event => { if (editing === 'new') await addGroupCalendarEvent(groupId, event); else await updateGroupCalendarEvent(groupId, event); setEditing(null); await load(); selectDay(calendarDay(Date.parse(event.startAt))); }} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F6F2' }, header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 }, back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, headerTitle: { flex: 1, alignItems: 'center', paddingRight: 44 }, title: { fontSize: 19, fontWeight: '700', color: '#262D42' }, subtitle: { color: '#777D8C', fontSize: 12, marginTop: 2 }, content: { padding: 16, paddingBottom: 90 }, sectionTitle: { fontSize: 20, fontWeight: '600', color: '#262D42', marginVertical: 10 }, upcoming: { gap: 12, paddingBottom: 8 }, eventCard: { width: 260, padding: 16, borderRadius: 16, backgroundColor: '#FFFFFF', borderLeftWidth: 5, gap: 7 }, eventTitle: { fontSize: 16, fontWeight: '600', color: '#262D42' }, eventDate: { fontSize: 12, color: '#677087' }, emptyText: { color: '#777D8C', paddingVertical: 20 }, monthHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 12 }, monthTitle: { fontSize: 19, fontWeight: '600', color: '#262D42' }, monthActions: { flexDirection: 'row' }, navButton: { minWidth: 38, minHeight: 42, alignItems: 'center', justifyContent: 'center' }, loading: { marginTop: 50 }, error: { color: '#B5414E', textAlign: 'center', padding: 14 }, addButton: { position: 'absolute', right: 20, bottom: 18, width: 58, height: 58, borderRadius: 22, backgroundColor: '#465FA5', alignItems: 'center', justifyContent: 'center' },
});
