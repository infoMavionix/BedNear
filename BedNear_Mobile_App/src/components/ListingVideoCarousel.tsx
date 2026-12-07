import React from 'react';
import {
  Dimensions,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Play, X, Video as VideoIcon } from 'lucide-react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import type { ListingVideo } from '../types/listing';

type Props = {
  videos: ListingVideo[];
};

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = SCREEN_WIDTH - 40;

export default function ListingVideoCarousel({ videos }: Props) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [selectedVideo, setSelectedVideo] =
    React.useState<ListingVideo | null>(null);

  const validVideos = React.useMemo(
    () =>
      [...(videos ?? [])]
        .filter(video => typeof video.videoUrl === 'string' && video.videoUrl.trim())
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [videos],
  );

  React.useEffect(() => {
    setActiveIndex(0);
    setSelectedVideo(null);
  }, [validVideos.length]);

  if (validVideos.length === 0) {
    return null;
  }

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <View style={styles.headingIcon}>
          <VideoIcon size={18} color="#6330AB" />
        </View>
        <View style={styles.headingTextWrap}>
          <Text style={styles.heading}>PG video tour</Text>
          <Text style={styles.subheading}>
            Take a closer look at this property
          </Text>
        </View>
        <Text style={styles.count}>{validVideos.length} video{validVideos.length === 1 ? '' : 's'}</Text>
      </View>

      <ScrollView
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CARD_WIDTH}
        snapToAlignment="start"
        onMomentumScrollEnd={event => {
          const nextIndex = Math.round(
            event.nativeEvent.contentOffset.x / CARD_WIDTH,
          );
          setActiveIndex(
            Math.max(0, Math.min(nextIndex, validVideos.length - 1)),
          );
        }}
      >
        {validVideos.map((video, index) => (
          <Pressable
            key={video.id}
            style={styles.card}
            onPress={() => setSelectedVideo(video)}
            accessibilityRole="button"
            accessibilityLabel={`Play ${video.title || `PG tour video ${index + 1}`}`}
          >
            <View style={styles.thumbnailWrap}>
              {video.thumbnailUrl ? (
                <Image
                  source={{ uri: video.thumbnailUrl }}
                  style={styles.thumbnail}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.thumbnailFallback}>
                  <VideoIcon size={34} color="#FFFFFF" />
                  <Text style={styles.fallbackText}>PG video tour</Text>
                </View>
              )}

              <View style={styles.thumbnailShade} />
              <View style={styles.playButton}>
                <Play size={25} color="#FFFFFF" fill="#FFFFFF" />
              </View>

              {video.duration != null && video.duration > 0 && (
                <View style={styles.durationBadge}>
                  <Text style={styles.durationText}>
                    {formatDuration(video.duration)}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.cardInfo}>
              <Text style={styles.videoTitle} numberOfLines={1}>
                {video.title?.trim() || `PG tour video ${index + 1}`}
              </Text>
              {!!video.description?.trim() && (
                <Text style={styles.videoDescription} numberOfLines={2}>
                  {video.description}
                </Text>
              )}
              <Text style={styles.tapHint}>Tap to watch</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {validVideos.length > 1 && (
        <View style={styles.pagination}>
          {validVideos.map((video, index) => (
            <View
              key={video.id}
              style={[
                styles.dot,
                activeIndex === index && styles.activeDot,
              ]}
            />
          ))}
        </View>
      )}

      <Modal
        visible={selectedVideo !== null}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setSelectedVideo(null)}
        statusBarTranslucent
      >
        {selectedVideo && (
          <VideoPlayerModal
            video={selectedVideo}
            onClose={() => setSelectedVideo(null)}
          />
        )}
      </Modal>
    </View>
  );
}


function VideoPlayerModal({
  video,
  onClose,
}: {
  video: ListingVideo;
  onClose: () => void;
}) {
  const player = useVideoPlayer(video.videoUrl, instance => {
    instance.loop = false;
  });

  React.useEffect(() => {
    player.play();

    // Do not manually pause or release the player here.
    // useVideoPlayer manages its native player lifecycle.
  }, [player]);

  return (
    <View style={styles.playerScreen}>
      <VideoView
        player={player}
        style={styles.videoPlayer}
        nativeControls
        contentFit="contain"
        fullscreenOptions={{
          enable: true,
        }}
        allowsPictureInPicture={false}
      />

      <Pressable
        style={styles.closeButton}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close video"
      >
        <X size={25} color="#FFFFFF" />
      </Pressable>

      <View style={styles.playerCaption}>
        <Text style={styles.playerTitle} numberOfLines={2}>
          {video.title?.trim() || 'PG video tour'}
        </Text>

        {!!video.description?.trim() && (
          <Text style={styles.playerDescription} numberOfLines={3}>
            {video.description}
          </Text>
        )}
      </View>
    </View>
  );
}

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remainingSeconds = total % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  section: {
    marginTop: 24,
    marginBottom: 22,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  headingIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EEE7FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingTextWrap: {
    flex: 1,
  },
  heading: {
    color: '#292230',
    fontSize: 17,
    fontWeight: '800',
  },
  subheading: {
    color: '#89818F',
    fontSize: 11,
    marginTop: 3,
  },
  count: {
    color: '#6330AB',
    fontSize: 11,
    fontWeight: '800',
  },
  card: {
    width: CARD_WIDTH,
    marginRight: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EAE2F1',
    overflow: 'hidden',
  },
  thumbnailWrap: {
    height: 185,
    backgroundColor: '#30243D',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  thumbnailFallback: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: '#49365F',
  },
  fallbackText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  thumbnailShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  playButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#6330AB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  durationBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  durationText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  cardInfo: {
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  videoTitle: {
    color: '#292230',
    fontSize: 14,
    fontWeight: '800',
  },
  videoDescription: {
    color: '#77717E',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 5,
  },
  tapHint: {
    color: '#6330AB',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 8,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D8CDE5',
  },
  activeDot: {
    width: 18,
    backgroundColor: '#6330AB',
  },
  playerScreen: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  closeButton: {
    position: 'absolute',
    top: 52,
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  playerCaption: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 38,
    padding: 13,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  playerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  playerDescription: {
    color: '#E9E4EF',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
});
