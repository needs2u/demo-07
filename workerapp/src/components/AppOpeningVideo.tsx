import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, StyleSheet, useWindowDimensions } from 'react-native';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';

// The opening animation: plays once, full screen and silent, over the app
// while it loads underneath, then fades out. It starts and ends on white,
// like the native splash before it, so the hand-off shows no seam. The
// customer app has the same component.
const OPENING_VIDEO = require('../../assets/videos/app-opening.mp4');

// No first frame by then (a phone that can't decode it, say): the logo the
// native splash showed stays up instead, until the app is ready.
const FIRST_FRAME_TIMEOUT_MS = 3000;
// The video is 4 s. If it is held up (the app sent to the background
// mid-play), the app is let through after this rather than kept waiting.
const MAX_PLAY_MS = 8000;
const FADE_OUT_MS = 250;

type Phase = 'loading' | 'playing' | 'ended' | 'failed';

interface AppOpeningVideoProps {
  // The app underneath is ready to be seen.
  appReady: boolean;
  // Something is on screen that the native splash can hand over to.
  onVisible: () => void;
  // Faded out: the caller unmounts it.
  onDone: () => void;
}

export const AppOpeningVideo: React.FC<AppOpeningVideoProps> = ({ appReady, onVisible, onDone }) => {
  const { width, height } = useWindowDimensions();
  const [phase, setPhase] = useState<Phase>('loading');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const opacity = useRef(new Animated.Value(1)).current;

  // Silent. The file has a sound track: volume 0 alongside muted, because
  // `muted` can take effect a beat after playback starts on some Android
  // devices. mixWithOthers: the partner's own music is never paused.
  const player = useVideoPlayer(OPENING_VIDEO, (p) => {
    p.loop = false;
    p.muted = true;
    p.volume = 0;
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });

  // The last frame stays on screen after playToEnd, so if the app is still
  // loading it simply holds there.
  useEventListener(player, 'playToEnd', () => setPhase('ended'));
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') setPhase((p) => (p === 'loading' ? 'failed' : 'ended'));
  });

  useEffect(() => {
    const firstFrame = setTimeout(() => setPhase((p) => (p === 'loading' ? 'failed' : p)), FIRST_FRAME_TIMEOUT_MS);
    const maxPlay = setTimeout(() => setPhase((p) => (p === 'playing' ? 'ended' : p)), MAX_PLAY_MS);
    // Players pause when the app goes to the background; carry on on return
    // (but never start it over once it has ended).
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && (phaseRef.current === 'loading' || phaseRef.current === 'playing')) player.play();
    });
    return () => {
      clearTimeout(firstFrame);
      clearTimeout(maxPlay);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (phase !== 'loading') onVisible();
  }, [phase]);

  const finished = (phase === 'ended' || phase === 'failed') && appReady;
  useEffect(() => {
    if (!finished) return;
    const fade = Animated.timing(opacity, { toValue: 0, duration: FADE_OUT_MS, useNativeDriver: true });
    fade.start(() => onDone());
    return () => fade.stop();
  }, [finished]);

  return (
    <Animated.View style={[styles.overlay, { opacity }]}>
      {phase === 'failed' ? (
        <Image source={require('../../assets/partner-logo.png')} style={styles.logo} resizeMode="contain" />
      ) : (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          // The video is portrait. On a phone it fills the screen, trimming
          // a little off the sides; on a landscape tablet it is shown whole,
          // as the white around it matches its background.
          contentFit={height >= width ? 'cover' : 'contain'}
          nativeControls={false}
          // A SurfaceView ignores the fade-out's opacity.
          surfaceType="textureView"
          onFirstFrameRender={() => setPhase((p) => (p === 'loading' ? 'playing' : p))}
        />
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10000,
  },
  logo: {
    width: 200,
    height: 200,
  },
});

export default AppOpeningVideo;
