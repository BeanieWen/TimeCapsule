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
      style={[styles.button, { width: size, height: size * 0.48, borderRadius: size * 0.24 }, disabled && styles.disabled]}
    >
      <View style={[styles.pill, { width: size, height: size * 0.48, borderRadius: size * 0.24 }]}>
        <View style={[styles.redHalf, { width: size * 0.5 }]} />
        <View style={styles.whiteHalf} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', overflow: 'hidden', borderWidth: 2, borderColor: '#E0202A', backgroundColor: '#FFFFFF' },
  redHalf: { height: '100%', backgroundColor: '#E0202A' },
  whiteHalf: { flex: 1, height: '100%', backgroundColor: '#FFFFFF' },
  disabled: { opacity: 0.45 },
});
