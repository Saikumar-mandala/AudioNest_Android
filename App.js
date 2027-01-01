import React from 'react';
import { View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from './src/context/AuthContext';
import { PlayerProvider } from './src/context/PlayerContext';
import HomeScreen from './src/screens/HomeScreen';
import LibraryScreen from './src/screens/LibraryScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import UploadScreen from './src/screens/UploadScreen';
import EditMediaScreen from './src/screens/EditMediaScreen';
import FoldersScreen from './src/screens/FoldersScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import MiniPlayer from './src/components/MiniPlayer';
import BottomTabBar from './src/components/BottomTabBar';
import ErrorBoundary from './src/components/ErrorBoundary';
import { navigationRef, notifyRouteChange } from './src/navigationRef';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();

function Root() {
  return (
    <View style={styles.root}>
      <NavigationContainer
        ref={(r) => { navigationRef.current = r; }}
        onReady={notifyRouteChange}
        onStateChange={notifyRouteChange}
      >
        <View style={styles.nav}>
          <Stack.Navigator
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: '700', fontSize: 17 },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.bg }
            }}
          >
            <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Library" component={LibraryScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Player" component={PlayerScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Sign in' }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Sign up' }} />
            <Stack.Screen name="Upload" component={UploadScreen} options={{ title: 'Upload' }} />
            <Stack.Screen name="EditMedia" component={EditMediaScreen} options={{ title: 'Edit media' }} />
            <Stack.Screen name="Folders" component={FoldersScreen} options={{ title: 'Folders' }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
          </Stack.Navigator>
        </View>
        <MiniPlayer />
        <BottomTabBar />
      </NavigationContainer>
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
        <AuthProvider>
          <PlayerProvider>
            <StatusBar style="light" />
            <Root />
          </PlayerProvider>
        </AuthProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  nav: { flex: 1 }
});
