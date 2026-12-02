import { Pressable, StyleSheet, View } from 'react-native';

export default function RecordButton({
  onPress,
  disabled = false,
  recording = false,
  accessibilityLabel = 'Record vlog',
  size = 62,
}: {
  onPress: () => void;
  disabled?: boolean;
  recording?: boolean;
  accessibilityLabel?: string;
  size?: number;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.button, { width: size, height: size, borderRadius: size / 2 }, disabled && styles.disabled]}
    >
      <View style={[styles.outerRing, { width: size * 0.82, height: size * 0.82, borderRadius: size * 0.41 }]}>
        <View style={[styles.innerRing, { width: size * 0.6, height: size * 0.6, borderRadius: size * 0.3 }]}>
          <View style={[styles.center, recording && styles.stopCenter, { width: recording ? size * 0.28 : size * 0.42, height: recording ? size * 0.28 : size * 0.42, borderRadius: recording ? size * 0.04 : size * 0.21 }]} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  outerRing: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FF3038', backgroundColor: '#FFFFFF' },
  innerRing: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  center: { backgroundColor: '#FF3038' },
  stopCenter: { backgroundColor: '#FF3038' },
  disabled: { opacity: 0.45 },
});
