import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deleteTemporaryVideo, rotateVideo } from '@/services/rotate-video';
import ProfileAvatar from '@/components/ProfileAvatar';
import { useLocalProfile } from '@/hooks/use-local-profile';
import { savePersonalVlog } from '@/storage/vlogs';
import { useDemoGroups } from '@/hooks/use-demo-groups';

function formatClock(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).replace(/\s?(AM|PM)/, (_, ampm: string) => ampm.toLowerCase());
}

// Kept as a component so the player is always created by a React hook.
function RecordedVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, instance => {
    instance.loop = true;
    instance.play();
  });
  return <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} />;
}

export default function VlogReviewScreen() {
  const { uri, capturedAt, groupId, replaceGroupId, showCancelChoice } = useLocalSearchParams<{uri?: string; capturedAt?: string; groupId?: string; replaceGroupId?: string; showCancelChoice?: string}>();
  const requestedGroupId = typeof groupId === 'string' ? groupId : undefined;
  const profile = useLocalProfile();
  const { groups, error: groupError, refresh: refreshGroups, loaded: groupsLoaded } = useDemoGroups();
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [myVlogSelected, setMyVlogSelected] = useState(false);
  // Expo Router may reuse this screen when another recording is opened. The
  // ID must therefore be derived from the current clip, not created once for
  // the lifetime of the mounted screen. A stable hash also keeps render pure.
  const clipId = useMemo(() => {
    const source = `${uri ?? ''}|${capturedAt ?? ''}`;
    let hash = 2166136261;
    for (let index = 0; index < source.length; index += 1) hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
    return `vlog-${(hash >>> 0).toString(36)}`;
  }, [uri, capturedAt]);
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCancelChoiceModal, setShowCancelChoiceModal] = useState(showCancelChoice === '1');
  const [uploadQueued, setUploadQueued] = useState(false);
  const savingRef = useRef(false);
  const uploadRequestedRef = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [processed, setProcessed] = useState<{ source?: string; attempt?: number; uri?: string; error?: string }>({});
  const currentResult = processed.source === uri && processed.attempt === attempt;
  const processedUri = currentResult ? processed.uri : undefined;
  const processingError = currentResult ? processed.error : undefined;
  // Snapshot the checked destinations at save time. The backend uses this
  // exact list to create the shared group links in the same transaction as
  // the personal vlog upload.
  const checkedGroupIds = [...new Set(selectedGroups.filter(id => id === requestedGroupId || groups.some(group => group.id === id)))];
  const availableGroups = checkedGroupIds;
  // Adding to My vlog must remain available even if the optional groups
  // request is slow or failed. A group recording keeps its requested group ID
  // in checkedGroupIds, and the backend validates membership during upload.
  const canSave = Boolean(processedUri && capturedAt && !saving && (myVlogSelected || checkedGroupIds.length > 0));

  useEffect(() => {
    if (!uri) return;
    const controller = new AbortController();
    let temporaryUri: string | undefined;
    void rotateVideo(uri, controller.signal).then(result => {
      if (controller.signal.aborted) {
        deleteTemporaryVideo(result);
        return;
      }
      temporaryUri = result;
      setProcessed({ source: uri, attempt, uri: result });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setProcessed({ source: uri, attempt, error: error instanceof Error ? error.message : 'Unable to prepare the video. Please try again.' });
      }
    });
    return () => {
      controller.abort();
      if (temporaryUri) deleteTemporaryVideo(temporaryUri);
    };
  }, [uri, attempt]);

  // If the user tapped Upload while the clip was still being prepared, finish
  // the upload automatically as soon as the processed file becomes available.
  useEffect(() => {
    if (!processedUri || !uploadRequestedRef.current || savingRef.current) return;
    uploadRequestedRef.current = false;
    setUploadQueued(false);
    void addToVlog();
  }, [processedUri]);

  async function addToVlog() {
    if (!processedUri || !capturedAt || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const result = await savePersonalVlog(capturedAt, async () => {
        return {
          id: clipId,
          author: 'You',
          uri: processedUri,
          capturedAt,
          caption: caption.trim(),
        };
      }, checkedGroupIds, myVlogSelected, replaceGroupId && checkedGroupIds.includes(replaceGroupId) ? [replaceGroupId] : []);
      if (!result.saved) {
        Alert.alert('This clip was already uploaded', undefined, [
          { text: 'Close', onPress: () => router.dismissTo('/home') },
        ], { cancelable: false });
        return;
      }
      if (requestedGroupId && availableGroups.includes(requestedGroupId)) router.dismissTo({ pathname: '/group-vlogs', params: { groupId: requestedGroupId, capturedAt } });
      else router.dismissTo({ pathname: '/my-vlogs', params: { capturedAt } });
    } catch (error) {
      console.log(error);
      Alert.alert('Unable to add clip', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function discardClip() {
    if (saving) return;
    setShowCancelChoiceModal(false);
    router.replace({ pathname: '/vlog', params: requestedGroupId ? { groupId: requestedGroupId } : {} });
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable disabled={saving} onPress={discardClip} accessibilityLabel="Discard recording">
            <Ionicons name="close" size={30} color="#262D42" />
          </Pressable>
          <Pressable disabled={!canSave} onPress={() => { void addToVlog(); }} accessibilityLabel="Add clip to your vlogs">
            <Text style={[styles.addText, !canSave && styles.faded]}>{saving ? 'Adding...' : 'Add'}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Preview the actual rotated file; text stays horizontal above it. */}
          <View style={styles.landscapeFrame}>
            {processedUri && <RecordedVideo key={processedUri} uri={processedUri} />}
            {!uri && <Text style={styles.errorText}>No clip selected</Text>}
            <View style={styles.clockAndCaption}>
              <Text style={styles.clock}>{capturedAt ? formatClock(capturedAt) : ''}</Text>
              <TextInput
                autoFocus
                style={styles.captionOnVideo}
                placeholder="Add a caption..."
                placeholderTextColor="#E3E3E3"
                value={caption}
                onChangeText={setCaption}
                maxLength={70}
                returnKeyType="done"
                autoCorrect
              />
            </View>
          </View>
          {uri && !processedUri && (
            <View style={styles.processingStatus} accessibilityLiveRegion="polite">
              {processingError ? (
                <>
                  <Text style={styles.processingError}>{processingError}</Text>
                  <Pressable style={styles.retryButton} onPress={() => setAttempt(current => current + 1)} accessibilityRole="button">
                    <Text style={styles.addText}>Retry</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <ActivityIndicator color="#465FA5" />
                  <Text style={styles.note}>Preparing your horizontal video…</Text>
                </>
              )}
            </View>
          )}
          <Text style={styles.sectionTitle}>Send to:</Text>
          <Pressable disabled={saving} style={[styles.destinationRow, !myVlogSelected && styles.unselected]} onPress={() => setMyVlogSelected(value => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: myVlogSelected }}>
            <ProfileAvatar uri={profile.photoUri} size={40} />
            <View style={styles.destinationText}>
              <Text style={styles.destinationTitle}>My vlog</Text>
              <Text style={styles.destinationName}>{profile.name}</Text>
            </View>
            <Ionicons name={myVlogSelected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color="#465FA5" />
          </Pressable>
          <Text style={styles.note}>Select My vlog and/or any groups. Choose at least one destination.</Text>
          {groupsLoaded && selectedGroups.length > availableGroups.length && <Text style={styles.note}>A previously selected group is no longer available. Your clip will be added to My vlog and the remaining selected groups.</Text>}
          {groups.map(group => (
            <Pressable key={group.id} disabled={saving} style={[styles.destinationRow, styles.groupDestination, !selectedGroups.includes(group.id) && styles.unselected]} onPress={() => setSelectedGroups(current => current.includes(group.id) ? current.filter(id => id !== group.id) : [...current, group.id])} accessibilityRole="checkbox" accessibilityState={{ checked: selectedGroups.includes(group.id) }} accessibilityLabel={`Share with ${group.name}`}>
              <Ionicons name="people-outline" size={30} color="#465FA5" />
              <View style={styles.destinationText}><Text style={styles.destinationTitle}>{group.name}</Text><Text style={styles.destinationName}>{group.members.length} members</Text></View>
              <Ionicons name={selectedGroups.includes(group.id) ? 'checkmark-circle' : 'ellipse-outline'} size={24} color="#465FA5" />
            </Pressable>
          ))}
          {!!groupError && <Pressable onPress={refreshGroups} accessibilityRole="button"><Text style={styles.processingError}>{groupError} Tap to retry groups.</Text></Pressable>}
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal transparent visible={showCancelChoiceModal} animationType="fade" onRequestClose={() => setShowCancelChoiceModal(false)}>
        <View style={styles.choiceBackdrop}>
          <View style={styles.choiceCard} accessibilityViewIsModal>
            <Text style={styles.choiceTitle}>What would you like to do?</Text>
            <Text style={styles.choiceText}>You can discard this recording or upload it to your vlog.</Text>
              <Pressable disabled={saving} style={styles.uploadChoice} onPress={() => {
                setShowCancelChoiceModal(false);
                if (canSave) void addToVlog();
                else {
                  uploadRequestedRef.current = true;
                  setUploadQueued(true);
                }
              }} accessibilityRole="button">
              <Text style={styles.uploadChoiceText}>{saving ? 'Adding…' : uploadQueued ? 'Upload queued…' : canSave ? 'Upload clip' : 'Prepare and upload'}</Text>
            </Pressable>
            <Pressable disabled={saving} style={styles.discardChoice} onPress={discardClip} accessibilityRole="button">
              <Text style={styles.discardChoiceText}>Discard clip</Text>
            </Pressable>
            <Pressable disabled={saving} style={styles.keepChoice} onPress={() => setShowCancelChoiceModal(false)} accessibilityRole="button">
              <Text style={styles.keepChoiceText}>Keep editing</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F6F2' },
  flex: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 17, paddingTop: 5, paddingBottom: 5 },
  addText: { color: '#465FA5', fontSize: 17, fontWeight: 'bold' },
  faded: { opacity: 0.5 },
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 45 },
  landscapeFrame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#151825', borderRadius: 14, overflow: 'hidden', justifyContent: 'center' },
  video: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  errorText: { color: '#FFFFFF', textAlign: 'center' },
  processingStatus: { alignItems: 'center', gap: 8, paddingVertical: 14 },
  processingError: { color: '#A52F3B', textAlign: 'center', lineHeight: 20 },
  retryButton: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 10, backgroundColor: '#EEF1FA' },
  clockAndCaption: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', gap: 6 },
  clock: { color: '#FFFFFF', fontSize: 19, fontWeight: 'bold', textShadowColor: '#000000', textShadowRadius: 7 },
  captionOnVideo: { width: '80%', minHeight: 34, color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.26)', borderBottomWidth: 1, borderBottomColor: '#EDEDED', borderRadius: 5, textAlign: 'center', fontSize: 14, padding: 4 },
  sectionTitle: { fontWeight: 'bold', fontSize: 17, color: '#262D42', marginTop: 17, marginBottom: 10 },
  destinationRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#EEF1FA', borderWidth: 1, borderColor: '#465FA5', padding: 13, borderRadius: 15 },
  destinationText: { flex: 1, gap: 3 },
  groupDestination: { marginTop: 10 },
  unselected: { backgroundColor: '#FFFFFF', borderColor: '#D7DBE5' },
  destinationTitle: { fontSize: 14, fontWeight: '600', color: '#262D42' },
  destinationName: { fontSize: 12, color: '#777D8C' },
  note: { fontSize: 12, color: '#777D8C', marginTop: 6, lineHeight: 18 },
  choiceBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.42)' },
  choiceCard: { width: '100%', maxWidth: 420, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22, gap: 12 },
  choiceTitle: { color: '#262D42', fontSize: 20, fontWeight: '700', textAlign: 'center' },
  choiceText: { color: '#777D8C', textAlign: 'center', lineHeight: 20, marginBottom: 4 },
  uploadChoice: { backgroundColor: '#465FA5', borderRadius: 13, padding: 14, alignItems: 'center' }, uploadChoiceText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  discardChoice: { backgroundColor: '#FBEAEC', borderRadius: 13, padding: 14, alignItems: 'center' }, discardChoiceText: { color: '#B5414E', fontWeight: '700', fontSize: 16 },
  keepChoice: { padding: 10, alignItems: 'center' }, keepChoiceText: { color: '#465FA5', fontWeight: '600' },
});
