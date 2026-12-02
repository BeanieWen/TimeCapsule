import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deleteLibraryMedia, listLibraryMedia, uploadLibraryMedia, type LibraryMedia } from '@/services/demo-api';
import { useAppTheme } from '@/theme/AppTheme';

function LibraryVideo({ uri }: { uri: string }) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  const player = useVideoPlayer(uri, instance => { instance.loop = true; instance.muted = true; instance.play(); });
  return <VideoView pointerEvents="none" player={player} style={styles.media} contentFit="cover" nativeControls={false} />;
}

function VideoViewer({ uri }: { uri: string }) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  const player = useVideoPlayer(uri, instance => { instance.loop = false; instance.muted = false; });
  return <>
    <VideoView player={player} style={styles.viewerMedia} contentFit="contain" nativeControls />
    <Pressable style={styles.replayButton} onPress={() => { player.seekBy(-player.currentTime); player.play(); }} accessibilityRole="button" accessibilityLabel="Replay video">
      <Ionicons name="refresh" size={19} color={colors.primaryForeground} />
      <Text style={styles.replayText}>Replay</Text>
    </Pressable>
  </>;
}

export default function PhotosScreen() {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  const [items, setItems] = useState<LibraryMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<LibraryMedia | null>(null);
  const load = useCallback(async () => { setLoading(true); setError(''); try { setItems(await listLibraryMedia()); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load your library.'); } finally { setLoading(false); } }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function pickMedia() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert('Permission needed', 'Allow Photo Library access to upload media.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, quality: 0.9 });
    if (result.canceled || !result.assets.length) return;
    setUploading(true); setError('');
    try {
      const uploaded = await Promise.all(result.assets.map(asset => uploadLibraryMedia(asset.uri, asset.type === 'video' ? 'video' : 'photo', new Date().toISOString())));
      setItems(current => [...uploaded, ...current]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to upload the selected media.'); }
    finally { setUploading(false); }
  }
  async function remove(item: LibraryMedia) { try { await deleteLibraryMedia(item.id); setItems(current => current.filter(entry => entry.id !== item.id)); } catch (reason) { Alert.alert('Unable to delete media', reason instanceof Error ? reason.message : 'Please try again.'); } }

  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}><View><Text style={styles.title}>Photo Library</Text><Text style={styles.subtitle}>Your photos, snapshots, and uploaded videos</Text></View><Pressable disabled={uploading} style={styles.uploadButton} onPress={() => { void pickMedia(); }} accessibilityRole="button" accessibilityLabel="Upload media">{uploading ? <ActivityIndicator color={colors.primaryForeground} /> : <Ionicons name="add" size={26} color={colors.primaryForeground} />}</Pressable></View>
    {!!error && <Pressable onPress={() => { void load(); }}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable>}
    {loading ? <ActivityIndicator style={styles.loading} color="#465FA5" /> : items.length === 0 ? <View style={styles.empty}><Ionicons name="images-outline" size={54} color="#AAB0C0" /><Text style={styles.emptyTitle}>Your library is empty</Text><Text style={styles.emptyText}>Upload photos and videos, or take a snapshot from the recording screen.</Text></View> : <View style={styles.grid}>{items.map(item => <View key={item.id} style={styles.card}><Pressable onPress={() => setSelected(item)} accessibilityRole="button" accessibilityLabel={`Open ${item.kind}`}><View><View pointerEvents="none">{item.kind === 'photo' ? <Image source={{ uri: item.uri }} style={styles.media} /> : <LibraryVideo uri={item.uri} />}<View style={styles.openBadge}><Ionicons name={item.kind === 'video' ? 'play' : 'expand'} size={15} color="#FFFFFF" /></View></View></View></Pressable><View style={styles.cardFooter}><Ionicons name={item.kind === 'video' ? 'videocam' : 'image'} size={16} color="#465FA5" /><Text style={styles.date}>{new Date(item.capturedAt).toLocaleDateString()}</Text><Pressable onPress={() => { void remove(item); }} accessibilityRole="button" accessibilityLabel="Delete media"><Ionicons name="trash-outline" size={17} color="#B5414E" /></Pressable></View></View>)}</View>}
    {selected && <View style={styles.viewerBackdrop} accessibilityViewIsModal>
      <Pressable style={styles.viewerClose} onPress={() => setSelected(null)} accessibilityRole="button" accessibilityLabel="Close media viewer"><Ionicons name="close" size={30} color="#FFFFFF" /></Pressable>
      {selected.kind === 'photo' ? <Image source={{ uri: selected.uri }} style={styles.viewerMedia} resizeMode="contain" /> : <VideoViewer uri={selected.uri} />}
      {!!selected.caption && <Text style={styles.viewerCaption}>{selected.caption}</Text>}
    </View>}
  </SafeAreaView>;
}

function createStyles(colors: ReturnType<typeof useAppTheme>['colors']) { return StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: 18 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }, title: { fontSize: 27, fontWeight: '700', color: colors.text }, subtitle: { color: colors.mutedText, marginTop: 4 }, uploadButton: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, loading: { marginTop: 40 }, error: { color: colors.danger, textAlign: 'center', marginBottom: 12 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, card: { width: '31.8%', minWidth: 100, backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden' }, media: { width: '100%', aspectRatio: 1, backgroundColor: colors.surfaceMuted }, openBadge: { position: 'absolute', right: 8, bottom: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(38,45,66,0.75)', alignItems: 'center', justifyContent: 'center' }, cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 }, date: { flex: 1, color: colors.mutedText, fontSize: 11 }, empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }, emptyTitle: { color: colors.text, fontSize: 19, fontWeight: '600', marginTop: 14 }, emptyText: { color: colors.mutedText, textAlign: 'center', marginTop: 7, lineHeight: 20 }, viewerBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100, elevation: 100, backgroundColor: 'rgba(18,22,34,0.96)', alignItems: 'center', justifyContent: 'center', padding: 20 }, viewerClose: { position: 'absolute', top: 22, right: 22, zIndex: 2, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' }, viewerMedia: { width: '100%', height: '72%' }, replayButton: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10, marginTop: 14 }, replayText: { color: colors.primaryForeground, fontWeight: '700' }, viewerCaption: { color: '#FFFFFF', textAlign: 'center', marginTop: 14, maxWidth: 600 },
}); }
