
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/theme/AppTheme';

export default function PhotosScreen() {
  const { colors } = useAppTheme();

  // Receive the moment sent from Home
  const { moment } = useLocalSearchParams<{
    moment?: string;
  }>();

  return (
    <View style={[styles.container,{backgroundColor:colors.background}]}>

      <Text style={[styles.title,{color:colors.text}]}>
        Photo Library
      </Text>

      <Text style={[styles.subtitle,{color:colors.mutedText}]}>
        Your moment:
      </Text>

      <Text style={[styles.momentText,{color:colors.primary}]}>
        {moment || 'No moment entered yet'}
      </Text>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 20,
  },
  title: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#333333',
  },
  subtitle: {
    fontSize: 16,
    marginTop: 15,
    color: '#777777',
  },
  momentText: {
    fontSize: 22,
    marginTop: 10,
    fontWeight: 'bold',
    color: '#465FA5',
  },
});
