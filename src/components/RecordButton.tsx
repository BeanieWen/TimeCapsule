import { Pressable, StyleSheet, View } from 'react-native';

export default function RecordButton({
  onPress,
  disabled = false,
  accessibilityLabel = 'Record vlog',
  size = 62,
}: {
  onPress: () => void;
  disabled?: boolean;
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
      <View style={[styles.outerRing, { width: size * 0.78, height: size * 0.78, borderRadius: size * 0.39 }]}>
        <View style={[styles.innerRing, { width: size * 0.56, height: size * 0.56, borderRadius: size * 0.28 }]}>
          <View style={[styles.center, { width: size * 0.39, height: size * 0.39, borderRadius: size * 0.195 }]} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  outerRing: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#E0202A', backgroundColor: '#FFFFFF' },
  innerRing: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#E0202A', backgroundColor: '#FFFFFF' },
  center: { backgroundColor: '#E0202A' },
  disabled: { opacity: 0.45 },
});
