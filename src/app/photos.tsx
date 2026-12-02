import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deleteLibraryMedia, listLibraryMedia, uploadLibraryMedia, type LibraryMedia } from '@/services/demo-api';

function LibraryVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, instance => { instance.loop = true; instance.muted = true; instance.play(); });
  return <VideoView player={player} style={styles.media} contentFit="cover" nativeControls={false} />;
}

export default function PhotosScreen() {
  const [items, setItems] = useState<LibraryMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { setItems(await listLibraryMedia()); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load your library.'); } finally { setLoading(false); } }, []);
  useEffect(() => { void load(); }, [load]);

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
    <View style={styles.header}><View><Text style={styles.title}>Photo Library</Text><Text style={styles.subtitle}>Your photos, snapshots, and uploaded videos</Text></View><Pressable disabled={uploading} style={styles.uploadButton} onPress={() => { void pickMedia(); }} accessibilityRole="button" accessibilityLabel="Upload media">{uploading ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="add" size={26} color="#FFFFFF" />}</Pressable></View>
    {!!error && <Pressable onPress={() => { void load(); }}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable>}
    {loading ? <ActivityIndicator style={styles.loading} color="#465FA5" /> : items.length === 0 ? <View style={styles.empty}><Ionicons name="images-outline" size={54} color="#AAB0C0" /><Text style={styles.emptyTitle}>Your library is empty</Text><Text style={styles.emptyText}>Upload photos and videos, or take a snapshot from the recording screen.</Text></View> : <View style={styles.grid}>{items.map(item => <View key={item.id} style={styles.card}>{item.kind === 'photo' ? <Image source={{ uri: item.uri }} style={styles.media} /> : <LibraryVideo uri={item.uri} />}<View style={styles.cardFooter}><Ionicons name={item.kind === 'video' ? 'videocam' : 'image'} size={16} color="#465FA5" /><Text style={styles.date}>{new Date(item.capturedAt).toLocaleDateString()}</Text><Pressable onPress={() => { void remove(item); }} accessibilityRole="button" accessibilityLabel="Delete media"><Ionicons name="trash-outline" size={17} color="#B5414E" /></Pressable></View></View>)}</View>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F6F2', padding: 18 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }, title: { fontSize: 27, fontWeight: '700', color: '#262D42' }, subtitle: { color: '#777D8C', marginTop: 4 }, uploadButton: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#465FA5', alignItems: 'center', justifyContent: 'center' }, loading: { marginTop: 40 }, error: { color: '#B5414E', textAlign: 'center', marginBottom: 12 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, card: { width: '31.8%', minWidth: 100, backgroundColor: '#FFFFFF', borderRadius: 14, overflow: 'hidden' }, media: { width: '100%', aspectRatio: 1, backgroundColor: '#DDE0E8' }, cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 }, date: { flex: 1, color: '#777D8C', fontSize: 11 }, empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }, emptyTitle: { color: '#262D42', fontSize: 19, fontWeight: '600', marginTop: 14 }, emptyText: { color: '#777D8C', textAlign: 'center', marginTop: 7, lineHeight: 20 },
});
