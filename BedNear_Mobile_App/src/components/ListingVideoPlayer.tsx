import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { X } from 'lucide-react-native';

type Props = {
  visible: boolean;
  videoUrl: string;
  title?: string | null;
  onClose: () => void;
};

export default function ListingVideoPlayer({
  visible,
  videoUrl,
  title,
  onClose,
}: Props) {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <ActiveVideo
        videoUrl={videoUrl}
        title={title}
        onClose={onClose}
      />
    </Modal>
  );
}

function ActiveVideo({
  videoUrl,
  title,
  onClose,
}: {
  videoUrl: string;
  title?: string | null;
  onClose: () => void;
}) {
  const player = useVideoPlayer(videoUrl, instance => {
    instance.loop = false;
  });

  React.useEffect(() => {
    player.play();

    // expo-video releases the player when this component unmounts.
    // Do not call pause() here: it can run after native release.
  }, [player]);

  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={styles.video}
        nativeControls
        contentFit="contain"
      />

      <Pressable
        style={styles.closeButton}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close video"
      >
        <X color="#FFFFFF" size={25} />
      </Pressable>

      <Text style={styles.label} numberOfLines={2}>
        {title?.trim() || 'BedNear PG Tour'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '78%',
  },
  closeButton: {
    position: 'absolute',
    top: 48,
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 22,
    backgroundColor: '#333333',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  label: {
    color: '#FFFFFF',
    textAlign: 'center',
    marginHorizontal: 20,
    marginTop: 15,
    fontSize: 14,
    fontWeight: '700',
  },
});