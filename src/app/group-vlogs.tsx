import Ionicons from '@expo/vector-icons/Ionicons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Image, KeyboardAvoidingView, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GroupDetails from '@/components/GroupDetails';
import ProfileAvatar from '@/components/ProfileAvatar';
import VlogPlayback from '@/components/VlogPlayback';
import { useFocusedClock } from '@/hooks/use-focused-clock';
import { DemoApiError, getGroupFeed, removeLibraryMediaFromGroup, removeVlogFromGroup } from '@/services/demo-api';
import { ensureDemoProfile } from '@/storage/demo-profile';
import { updateVlogCaption } from '@/storage/vlogs';
import type { GroupFeed } from '@/types/demo';
import type { SavedVlog } from '@/types/vlog';
import type { GroupMedia } from '@/types/demo';
import { dayLabel, dayStart, groupDayHours, hourStart, moveDay, moveHour, vlogGesture } from '@/utils/vlog-timeline';

function TimelineScrollbar({ index, count }: { index: number; count: number }) {
  const thumb = count <= 1 ? 100 : Math.max(18, 100 / count);
  const left = count <= 1 ? 0 : (index / Math.max(1, count - 1)) * (100 - thumb);
  return <View style={styles.scrollTrack} accessibilityRole="adjustable" accessibilityLabel={`Timeline position ${index + 1} of ${count}`}>
    <View style={[styles.scrollThumb, { width: `${thumb}%`, left: `${left}%` }]} />
  </View>;
}

function GroupMediaViewer({ post, onClose, canRemove, onRemove }: { post: SavedVlog; onClose: () => void; canRemove: boolean; onRemove: () => void }) {
  const player = useVideoPlayer(post.uri, instance => { instance.loop = false; instance.muted = false; });
  return <View style={styles.viewerBackdrop} accessibilityViewIsModal>
    <Pressable style={styles.viewerClose} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close media viewer"><Ionicons name="close" size={30} color="#FFFFFF" /></Pressable>
    <VideoView player={player} style={styles.viewerVideo} contentFit="contain" nativeControls />
    <Text style={styles.viewerCaption}>{post.author}{post.caption ? ` · ${post.caption}` : ''}</Text>
    <Pressable style={styles.replayButton} onPress={() => { player.seekBy(-player.currentTime); player.play(); }} accessibilityRole="button" accessibilityLabel="Replay group vlog"><Ionicons name="refresh" size={19} color="#FFFFFF" /><Text style={styles.replayText}>Replay</Text></Pressable>
    {canRemove && <Pressable style={styles.replayButton} onPress={onRemove} accessibilityRole="button"><Ionicons name="trash-outline" size={19} color="#FFFFFF" /><Text style={styles.replayText}>Remove from group</Text></Pressable>}
  </View>;
}

function GroupLibraryViewer({ media, onClose, canRemove, onRemove }: { media: GroupMedia; onClose: () => void; canRemove: boolean; onRemove: () => void }) {
  const player = useVideoPlayer(media.kind === 'video' ? media.uri : '', instance => { instance.loop = false; });
  return <View style={styles.viewerBackdrop} accessibilityViewIsModal>
    <Pressable style={styles.viewerClose} onPress={onClose}><Ionicons name="close" size={30} color="#FFFFFF" /></Pressable>
    {media.kind === 'photo' ? <Image source={{ uri: media.uri }} style={styles.viewerVideo} resizeMode="contain" /> : <VideoView player={player} style={styles.viewerVideo} contentFit="contain" nativeControls />}
    {!!media.caption && <Text style={styles.viewerCaption}>{media.caption}</Text>}
    {canRemove && <Pressable style={styles.replayButton} onPress={onRemove}><Ionicons name="trash-outline" size={19} color="#FFFFFF" /><Text style={styles.replayText}>Remove from group</Text></Pressable>}
  </View>;
}

export default function GroupVlogsScreen() {
  const { groupId, capturedAt } = useLocalSearchParams<{ groupId?: string; capturedAt?: string }>();
  const focused = useIsFocused();
  const now = useFocusedClock();
  const [viewerId, setViewerId] = useState<string>();
  const [feed, setFeed] = useState<GroupFeed | null>(null);
  const [error, setError] = useState('');
  const [details, setDetails] = useState(false);
  const [frameWidth, setFrameWidth] = useState(0);
  const [selection, setSelection] = useState<{ day: number | null; hour: number | null }>({ day: null, hour: null });
  const [toast, setToast] = useState('');
  const [selectedPost, setSelectedPost] = useState<SavedVlog | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<GroupMedia | null>(null);
  const [captionEditor, setCaptionEditor] = useState<{ id: string; caption: string } | null>(null);
  const [savingCaption, setSavingCaption] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    let pending = false;
    let initial = true;
    async function load() {
      if (!groupId || pending || AppState.currentState === 'background') return;
      pending = true;
      try {
        const profile = await ensureDemoProfile();
        const result = await getGroupFeed(groupId);
        if (!active) return;
        setViewerId(profile.id); setFeed(result); setError('');
        if (initial) {
          const requested = capturedAt ? Date.parse(capturedAt) : NaN;
          const current = Date.now();
          setSelection(Number.isFinite(requested) && requested <= current ? {
            day: dayStart(requested) === dayStart(current) ? null : dayStart(requested),
            hour: hourStart(requested) === hourStart(current) ? null : hourStart(requested),
          } : { day: null, hour: null });
          initial = false;
        }
      } catch (reason) {
        if (!active) return;
        if (reason instanceof DemoApiError && (reason.status === 404 || reason.status === 401)) { router.dismissTo('/home'); return; }
        setError(reason instanceof Error ? reason.message : 'Unable to load this group.');
      } finally { pending = false; }
    }
    void load();
    const timer = setInterval(() => { void load(); }, 5000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, [groupId, capturedAt]));

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 1200);
    return () => clearTimeout(timer);
  }, [toast]);

  const selectedDay = Math.min(selection.day ?? dayStart(now), dayStart(now));
  const hours = useMemo(() => groupDayHours(feed?.posts ?? [], feed?.group.members.map(member => member.id) ?? [], selectedDay, now), [feed, selectedDay, now]);
  const requestedIndex = hours.findIndex(slot => slot.hour === selection.hour);
  const index = requestedIndex < 0 ? hours.length - 1 : requestedIndex;
  const slot = hours[index];
  const changeDay = useCallback((direction: -1 | 1) => {
    const current = Date.now();
    const next = moveDay(selectedDay, direction, current);
    if (next === selectedDay) return;
    setSelection({ day: next === dayStart(current) ? null : next, hour: null });
    setToast(dayLabel(next, current));
  }, [selectedDay]);
  const changeHour = useCallback((direction: -1 | 1) => {
    const next = moveHour(index, direction, hours.length);
    if (next === index) return;
    setSelection({ day: selectedDay === dayStart(now) ? null : selectedDay, hour: hours[next].hour === hourStart(now) ? null : hours[next].hour });
  }, [hours, index, now, selectedDay]);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => !details && Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      const action = vlogGesture(gesture.dx, gesture.dy, 0, 0);
      if (action?.kind === 'day') changeDay(action.direction);
    },
    onPanResponderTerminationRequest: () => true,
  }), [changeDay, details]);
  const clock = (value: string | number) => new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, '').toLowerCase();
  function removeGroupPost(post: SavedVlog) {
    if (post.userId !== viewerId || !groupId) return;
    void removeVlogFromGroup(groupId, post.id).then(() => getGroupFeed(groupId)).then(setFeed).catch(reason => setError(reason instanceof Error ? reason.message : 'Unable to remove vlog.'));
  }
  async function saveGroupCaption() {
    if (!captionEditor || savingCaption || !groupId) return;
    setSavingCaption(true);
    try {
      await updateVlogCaption(captionEditor.id, captionEditor.caption);
      setCaptionEditor(null);
      setFeed(await getGroupFeed(groupId));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update caption.');
    } finally {
      setSavingCaption(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable style={styles.headerButton} onPress={() => router.dismissTo('/home')} accessibilityRole="button" accessibilityLabel="Return Home"><Ionicons name="arrow-back" size={27} color="#262D42" /></Pressable>
        <Pressable disabled={!feed} style={styles.groupTitle} onPress={() => setDetails(true)} accessibilityRole="button" accessibilityLabel="Open group details">
          <Text style={styles.title} numberOfLines={1}>{feed?.group.name ?? 'Group'}</Text>
          <Ionicons name="chevron-forward" size={18} color="#858B9B" accessible={false} />
        </Pressable>
        <Pressable style={styles.calendarButton} onPress={() => feed && router.push({ pathname: '/group-calendar', params: { groupId, groupName: feed.group.name } })} accessibilityRole="button" accessibilityLabel="Open shared group calendar"><Ionicons name="calendar-outline" size={23} color="#465FA5" /></Pressable>
        <View style={styles.headerButton} />
      </View>
      {!!toast && <View pointerEvents="none" style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View>}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!feed ? <View style={styles.loading}>{!error && <ActivityIndicator color="#465FA5" />}</View> : (
        <View style={styles.stage} {...pan.panHandlers}>
          <ScrollView contentContainerStyle={styles.content}>
            {!!feed.media?.length && <View style={styles.librarySection}><Text style={styles.libraryTitle}>Shared media</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.libraryRow}>{feed.media.map(media => <Pressable key={media.id} style={styles.libraryTile} onPress={() => setSelectedMedia(media)}><Image source={{ uri: media.uri }} style={styles.libraryImage} /><Ionicons name={media.kind === 'video' ? 'play' : 'expand'} size={16} color="#FFFFFF" style={styles.libraryBadge} /></Pressable>)}</ScrollView></View>}
            {feed.group.members.map(member => {
              const post = slot.posts[member.id];
              return <View key={member.id} style={styles.card}>
                <View style={styles.profileRow}><ProfileAvatar uri={member.photoUri} size={42} /><Text style={styles.name} numberOfLines={1}>{member.name}</Text>
                  {post?.userId === viewerId && <View style={styles.cardActions}>
                    <Pressable style={styles.iconAction} onPress={() => setCaptionEditor({ id: post.id, caption: post.caption })} hitSlop={8} accessibilityRole="button" accessibilityLabel="Edit vlog caption"><Ionicons name="create-outline" size={21} color="#465FA5" /></Pressable>
                    <Pressable style={styles.iconAction} onPress={() => removeGroupPost(post)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove your vlog from this group"><Ionicons name="trash-outline" size={21} color="#B5414E" /></Pressable>
                  </View>}
                </View>
                <Pressable style={[styles.frame, !post && styles.empty]} onPress={event => {
                  const action = vlogGesture(0, 0, event.nativeEvent.locationX, frameWidth);
                  if (action) changeHour(action.direction);
                }} onLayout={event => setFrameWidth(event.nativeEvent.layout.width)} accessibilityRole="button" accessibilityLabel={`${member.name}, ${clock(slot.hour)}${post ? '' : ', no vlog'}, tap left or right for hours`}>
                  {post && focused && !details && <VlogPlayback key={post.id} uri={post.uri} />}
                  {post && <Pressable style={styles.mediaOpenButton} onPress={() => setSelectedPost(post)} accessibilityRole="button" accessibilityLabel={`View ${member.name}'s vlog`}><Ionicons name="play" size={24} color="#FFFFFF" /></Pressable>}
                  <View pointerEvents="none" style={styles.annotations}>
                    {(post || Object.keys(slot.posts).length > 0 || slot.hour === hourStart(now)) && <Text style={post ? styles.clock : styles.blankClock}>{clock(post?.capturedAt ?? slot.hour)}</Text>}
                    {!!post?.caption && <Text style={styles.caption}>{post.caption}</Text>}
                  </View>
                </Pressable>
              </View>;
            })}
            <View accessibilityLabel={`Hour ${index + 1} of ${hours.length}${slot.complete ? ', all members posted' : ''}`}>
              <View style={styles.timelineHeader}>
                <Ionicons name="chevron-back" size={17} color="#858B9B" />
                <TimelineScrollbar index={index} count={hours.length} />
                <Ionicons name="chevron-forward" size={17} color="#858B9B" />
              </View>
              <Text style={styles.timelinePosition}>{index + 1} / {hours.length}</Text>
              <Text style={styles.swipeHint}>Swipe left or right to browse days · tap a clip’s sides to browse hours</Text>
            </View>
          </ScrollView>
        </View>
      )}
      {details && feed && <GroupDetails group={feed.group} userId={viewerId} onClose={() => setDetails(false)} onChanged={group => setFeed(current => current ? { ...current, group } : current)} onExited={() => router.dismissTo('/home')} />}
      <Modal transparent animationType="fade" visible={captionEditor !== null} onRequestClose={() => { if (!savingCaption) setCaptionEditor(null); }}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior="padding">
          <View style={styles.editorCard} accessibilityViewIsModal>
            <Text style={styles.editorTitle}>Edit caption</Text>
            <TextInput autoFocus style={styles.captionInput} value={captionEditor?.caption ?? ''} onChangeText={caption => setCaptionEditor(current => current ? { ...current, caption } : null)} maxLength={70} placeholder="Add a caption..." placeholderTextColor="#777D8C" editable={!savingCaption} />
            <View style={styles.editorActions}>
              <Pressable disabled={savingCaption} style={styles.actionButton} onPress={() => setCaptionEditor(null)}><Text style={styles.actionText}>Cancel</Text></Pressable>
              <Pressable disabled={savingCaption} style={styles.actionButton} onPress={() => { void saveGroupCaption(); }}><Text style={styles.actionText}>{savingCaption ? 'Saving...' : 'Save'}</Text></Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      {selectedPost && <GroupMediaViewer post={selectedPost} onClose={() => setSelectedPost(null)} canRemove={selectedPost.userId === viewerId} onRemove={() => { void removeVlogFromGroup(groupId!, selectedPost.id).then(() => { setSelectedPost(null); return getGroupFeed(groupId!); }).then(setFeed).catch(reason => setError(reason instanceof Error ? reason.message : 'Unable to remove vlog.')); }} />}
      {selectedMedia && <GroupLibraryViewer media={selectedMedia} onClose={() => setSelectedMedia(null)} canRemove={selectedMedia.ownerId === viewerId} onRemove={() => { void removeLibraryMediaFromGroup(groupId!, selectedMedia.id).then(() => { setSelectedMedia(null); return getGroupFeed(groupId!); }).then(setFeed).catch(reason => setError(reason instanceof Error ? reason.message : 'Unable to remove media.')); }} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F6F2' }, header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 56 }, headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, groupTitle: { flex: 1, padding: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, calendarButton: { width: 44, height: 44, borderRadius: 16, backgroundColor: '#E9EBF3', alignItems: 'center', justifyContent: 'center' }, title: { flexShrink: 1, textAlign: 'center', fontSize: 19, fontWeight: '600', color: '#262D42' },
  loading: { flex: 1, justifyContent: 'center' }, error: { color: '#B5414E', padding: 14, textAlign: 'center' }, stage: { flex: 1 }, content: { padding: 18, gap: 16, paddingBottom: 24 },
  timelineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, scrollTrack: { position: 'relative', flex: 1, maxWidth: 280, height: 5, borderRadius: 3, backgroundColor: '#D9DDE7', overflow: 'hidden' }, scrollThumb: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3, backgroundColor: '#465FA5' }, timelinePosition: { color: '#858B9B', fontSize: 11, textAlign: 'center', marginTop: 5 }, swipeHint: { color: '#858B9B', fontSize: 11, textAlign: 'center', marginTop: 2 },
  card: { borderRadius: 22, backgroundColor: '#FFFFFF', paddingBottom: 12, overflow: 'hidden' }, profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }, name: { flex: 1, color: '#262D42', fontSize: 16, fontWeight: '600' }, cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto' }, iconAction: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF1FA' },
  frame: { aspectRatio: 16 / 9, marginHorizontal: 12, borderRadius: 14, overflow: 'hidden', backgroundColor: '#151825' }, empty: { backgroundColor: '#CDD0D8' }, mediaOpenButton: { position: 'absolute', left: '50%', top: '50%', marginLeft: -25, marginTop: -25, width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(38,45,66,0.78)', alignItems: 'center', justifyContent: 'center', zIndex: 2 }, annotations: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 7 }, clock: { fontSize: 19, color: '#FFFFFF', fontWeight: '600', textShadowColor: '#000000', textShadowRadius: 7 }, blankClock: { fontSize: 24, color: 'rgba(38,45,66,0.28)' }, caption: { color: '#FFFFFF', fontSize: 14, textAlign: 'center', paddingHorizontal: 16, textShadowColor: '#000000', textShadowRadius: 7 }, viewerBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100, elevation: 100, backgroundColor: 'rgba(18,22,34,0.97)', alignItems: 'center', justifyContent: 'center', padding: 20 }, viewerClose: { position: 'absolute', top: 22, right: 22, zIndex: 2, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' }, viewerVideo: { width: '100%', height: '72%' }, viewerCaption: { color: '#FFFFFF', textAlign: 'center', marginTop: 12 }, replayButton: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#465FA5', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10, marginTop: 14 }, replayText: { color: '#FFFFFF', fontWeight: '700' },
  librarySection: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, gap: 10 }, libraryTitle: { color: '#262D42', fontSize: 16, fontWeight: '700' }, libraryRow: { gap: 10 }, libraryTile: { width: 92, height: 72, borderRadius: 10, overflow: 'hidden', backgroundColor: '#CDD0D8' }, libraryImage: { width: '100%', height: '100%' }, libraryBadge: { position: 'absolute', right: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10, padding: 3 }, footer: { paddingHorizontal: 20, paddingVertical: 12, alignItems: 'flex-end' }, toast: { position: 'absolute', alignSelf: 'center', top: 110, zIndex: 10, backgroundColor: '#262D42', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 22 }, toastText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(21,24,37,0.4)' }, editorCard: { width: '100%', maxWidth: 420, alignSelf: 'center', padding: 20, borderRadius: 20, backgroundColor: '#F7F6F2' }, editorTitle: { fontSize: 18, fontWeight: '600', color: '#262D42', marginBottom: 16 }, captionInput: { minHeight: 48, borderWidth: 1, borderColor: '#CDD0D8', borderRadius: 10, padding: 12, fontSize: 16, color: '#262D42', backgroundColor: '#FFFFFF' }, editorActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, marginTop: 10 }, actionButton: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }, actionText: { color: '#465FA5', fontWeight: '600' },
});
