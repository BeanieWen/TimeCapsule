import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name="home"
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name="photos"
        options={{ title: 'Photo Library' }}
      />

      <Stack.Screen
        name="vlog"
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name="calendar"
        options={{ title: 'Calendar' }}
      />

      <Stack.Screen
        name="steps"
        options={{ title: 'Step Counter' }}
      />

      <Stack.Screen
        name="profile"
        options={{ title: 'Profile' }}
      />

      <Stack.Screen
        name="vlog-review"
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name="my-vlogs"
        options={{ headerShown: false, gestureEnabled: false }}
      />

      <Stack.Screen name="group-vlogs" options={{ headerShown: false, gestureEnabled: false }} />

    </Stack>
  );
}
