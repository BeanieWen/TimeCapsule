
import Ionicons from '@expo/vector-icons/Ionicons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import HomeUpcomingEvents from '@/components/HomeUpcomingEvents';
import HomeGroups from '@/components/HomeGroups';
import { listLibraryMedia, type LibraryMedia } from '@/services/demo-api';

function HomeMediaPreview({ item }: { item: LibraryMedia | null }) {
  const player = useVideoPlayer(item?.kind === 'video' ? item.uri : '', instance => { instance.loop = true; instance.muted = true; instance.play(); });
  if (!item) return <View style={styles.mediaEmpty}><Ionicons name="images-outline" size={25} color="#AAB0C0" /><Text style={styles.mediaEmptyText}>No media yet</Text></View>;
  if (item.kind === 'photo') return <Image source={{ uri: item.uri }} style={styles.latestMedia} resizeMode="cover" />;
  return <VideoView pointerEvents="none" player={player} style={styles.latestMedia} contentFit="cover" nativeControls={false} />;
}

export default function HomeScreen() {
  const [groupActions, setGroupActions] = useState(false);
  const [latestMedia, setLatestMedia] = useState<LibraryMedia | null>(null);
  useEffect(() => { void listLibraryMedia().then(items => setLatestMedia(items[0] ?? null)).catch(() => setLatestMedia(null)); }, []);
  return (
    <SafeAreaView style={styles.container}>

      {/* Main scrollable content */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.content}
      >

        {/* HEADER */}
        <View style={styles.header}>

          <Image
            source={require('../../assets/images/timecapsule-logo.png')}
            style={styles.appLogo}
            resizeMode="contain"
            accessibilityLabel="TimeCapsule"
          />

          <View style={styles.headerActions}>
          <Pressable
            style={styles.notificationButton}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={() =>
              Alert.alert(
                'Notifications',
                'Your notifications will appear here.'
              )
            }
          >
            <Ionicons
              name="notifications-outline"
              size={27}
              color="#262D42"
            />
          </Pressable>
          </View>

        </View>

        {/* COMING UP */}
        <HomeUpcomingEvents />

        <Pressable
          style={styles.mediaCard}
          accessibilityRole="button"
          accessibilityLabel="Open your photo library"
          onPress={() => router.push('/photos')}
        >
          <HomeMediaPreview item={latestMedia} />
          <View style={styles.mediaCardText}><Text style={styles.mediaTitle}>{latestMedia ? 'Latest media' : 'Photo Library'}</Text><Text style={styles.mediaSubtitle}>{latestMedia ? new Date(latestMedia.capturedAt).toLocaleDateString() : 'Upload photos and videos'}</Text></View>
          <Ionicons name="chevron-forward" size={21} color="#858B9B" />
        </Pressable>

        <HomeGroups open={groupActions} onOpen={() => setGroupActions(true)} onClose={() => setGroupActions(false)} />

        {/* STEP COUNTER */}
        <Pressable
          style={styles.stepsCard}
          onPress={() => router.push('/steps')}
        >

          <View style={styles.stepsHeader}>
            <Ionicons
              name="footsteps-outline"
              size={24}
              color="#465FA5"
            />

            <Text style={styles.stepsTitle}>
              Steps
            </Text>
          </View>

          <View style={styles.stepsData}>
            <Text style={styles.stepsNumber}>
              100
            </Text>

            <Text style={styles.stepsLabel}>
              steps today
            </Text>
          </View>

          <Text style={styles.sampleText}>
            Sample data
          </Text>

        </Pressable>

      </ScrollView>

      {/* FIXED BOTTOM NAVIGATION */}
      <View style={styles.bottomNav}>

        {/* Home */}
        <Pressable
          style={[styles.navButton, styles.activeNavButton]}
          accessibilityRole="button"
          accessibilityLabel="Home"
          onPress={() => router.replace('/home')}
        >
          <Ionicons
            name="home"
            size={25}
            color="#465FA5"
          />
        </Pressable>

        {/* Photo Library */}
        <Pressable
          style={styles.navButton}
          accessibilityRole="button"
          accessibilityLabel="Photo Library"
          onPress={() => router.push('/photos')}
        >
          <Ionicons
            name="images-outline"
            size={25}
            color="#858B9B"
          />
        </Pressable>

        {/* Camera / Vlog */}
        <Pressable
          style={styles.navButton}
          accessibilityRole="button"
          accessibilityLabel="3-Second Vlog"
          onPress={() => router.push('/vlog')}
        >
          <Ionicons
            name="camera-outline"
            size={27}
            color="#858B9B"
          />
        </Pressable>

        {/* Calendar */}
        <Pressable
          style={styles.navButton}
          accessibilityRole="button"
          accessibilityLabel="Calendar"
          onPress={() => router.push('/calendar')}
        >
          <Ionicons
            name="calendar-outline"
            size={25}
            color="#858B9B"
          />
        </Pressable>

        {/* Profile */}
        <Pressable
          style={styles.navButton}
          accessibilityRole="button"
          accessibilityLabel="Profile"
          onPress={() => router.push('/profile')}
        >
          <Ionicons
            name="person-circle-outline"
            size={28}
            color="#858B9B"
          />
        </Pressable>

      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F6F2',
  },

  scrollArea: {
    flex: 1,
  },

  content: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 30,
  },

  // TOP HEADER
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 68,
    marginBottom: 20,
  },

  appTitle: {
    fontSize: 30,
    fontFamily: Platform.select({
      ios: 'Georgia-Bold',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: Platform.OS === 'ios' ? 'normal' : 'bold',
    color: '#262D42',
    letterSpacing: -1,
    flexShrink: 1,
  },
  appLogo: {
    width: 155,
    height: 64,
  },

  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E9EBF3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerActions: { flexDirection: 'row', gap: 8 },

  mediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    marginBottom: 16,
  },
  latestMedia: { width: 58, height: 58, borderRadius: 14, backgroundColor: '#DDE0E8' }, mediaEmpty: { width: 58, height: 58, borderRadius: 14, backgroundColor: '#E9EBF3', alignItems: 'center', justifyContent: 'center' }, mediaEmptyText: { color: '#858B9B', fontSize: 9, marginTop: 2 }, mediaCardText: { flex: 1, gap: 4 }, mediaTitle: { fontSize: 17, fontWeight: '700', color: '#262D42' }, mediaSubtitle: { fontSize: 12, color: '#777D8C' },

  // STEPS CARD
  stepsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },

  stepsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  stepsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#262D42',
  },

  stepsData: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 18,
  },

  stepsNumber: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#262D42',
  },

  stepsLabel: {
    fontSize: 14,
    color: '#777D8C',
  },

  sampleText: {
    fontSize: 11,
    color: '#9296A3',
    marginTop: 10,
  },

  // BOTTOM NAVIGATION
  bottomNav: {
    height: 68,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },

  navButton: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },

  activeNavButton: {
    backgroundColor: '#E9EBF3',
  },
});
