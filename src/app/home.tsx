
import Ionicons from '@expo/vector-icons/Ionicons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import {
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
import { loadSavedVlogs } from '@/storage/vlogs';
import { useAppTheme } from '@/theme/AppTheme';

function VideoThumbnail({ uri }: { uri: string }) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  const player = useVideoPlayer(uri, instance => { instance.loop = true; instance.muted = true; instance.play(); });
  return <VideoView key={uri} pointerEvents="none" player={player} style={styles.latestMedia} contentFit="cover" nativeControls={false} />;
}

function HomeMediaPreview({ item }: { item: LibraryMedia | null }) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  if (!item) return <View style={styles.mediaEmpty}><Ionicons name="images-outline" size={25} color={colors.mutedText} /><Text style={styles.mediaEmptyText}>No media yet</Text></View>;
  if (item.kind === 'photo') return <Image source={{ uri: item.uri }} style={styles.latestMedia} resizeMode="cover" />;
  return <VideoThumbnail uri={item.uri} />;
}

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  const [groupActions, setGroupActions] = useState(false);
  const [latestMedia, setLatestMedia] = useState<LibraryMedia | null>(null);
  const [latestVlog, setLatestVlog] = useState<LibraryMedia | null>(null);
  const refreshLatestMedia = useCallback(() => {
    void Promise.all([listLibraryMedia(), loadSavedVlogs()]).then(([items, vlogs]) => {
      setLatestMedia(items[0] ?? null);
      const latest = vlogs[0]
        ? { id: vlogs[0].id, kind: 'video' as const, caption: vlogs[0].caption, capturedAt: vlogs[0].capturedAt, uri: vlogs[0].uri }
        : items.find(item => item.kind === 'video') ?? null;
      setLatestVlog(latest);
    }).catch(() => {
      setLatestMedia(null);
      setLatestVlog(null);
    });
  }, []);
  useFocusEffect(useCallback(() => {
    refreshLatestMedia();
  }, [refreshLatestMedia]));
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
            style={[styles.appLogo, { tintColor: colors.logoTint }]}
            resizeMode="contain"
            accessibilityLabel="TimeCapsule"
          />

        </View>

        {/* COMING UP */}
        <HomeUpcomingEvents />

        <Pressable style={styles.mediaCard} accessibilityRole="button" accessibilityLabel="Open My Vlogs" onPress={() => router.push('/my-vlogs')}>
          <HomeMediaPreview item={latestVlog} />
          <View style={styles.mediaCardText}><Text style={styles.mediaTitle}>My Vlogs</Text><Text style={styles.mediaSubtitle}>{latestVlog ? 'Latest personal vlog' : 'No personal vlogs yet'}</Text></View>
          <Ionicons name="chevron-forward" size={21} color={colors.mutedText} />
        </Pressable>

        <Pressable
          style={styles.mediaCard}
          accessibilityRole="button"
          accessibilityLabel="Open your photo library"
          onPress={() => router.push('/photos')}
        >
          <HomeMediaPreview item={latestMedia} />
          <View style={styles.mediaCardText}><Text style={styles.mediaTitle}>{latestMedia ? 'Latest media' : 'Photo Library'}</Text><Text style={styles.mediaSubtitle}>{latestMedia ? new Date(latestMedia.capturedAt).toLocaleDateString() : 'Upload photos and videos'}</Text></View>
          <Ionicons name="chevron-forward" size={21} color={colors.mutedText} />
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
              color={colors.primary}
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

function createStyles(colors: ReturnType<typeof useAppTheme>['colors']) { return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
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
    color: colors.text,
    letterSpacing: -1,
    flexShrink: 1,
  },
  appLogo: {
    width: 155,
    height: 64,
  },

  mediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 12,
    marginBottom: 16,
  },
  latestMedia: { width: 58, height: 58, borderRadius: 14, backgroundColor: colors.surfaceMuted }, mediaEmpty: { width: 58, height: 58, borderRadius: 14, backgroundColor: colors.iconBackground, alignItems: 'center', justifyContent: 'center' }, mediaEmptyText: { color: colors.mutedText, fontSize: 9, marginTop: 2 }, mediaCardText: { flex: 1, gap: 4 }, mediaTitle: { fontSize: 17, fontWeight: '700', color: colors.text }, mediaSubtitle: { fontSize: 12, color: colors.mutedText },

  // STEPS CARD
  stepsCard: {
    backgroundColor: colors.surface,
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
    color: colors.text,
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
    color: colors.text,
  },

  stepsLabel: {
    fontSize: 14,
    color: colors.mutedText,
  },

  sampleText: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 10,
  },

  // BOTTOM NAVIGATION
  bottomNav: {
    height: 68,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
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
}); }
