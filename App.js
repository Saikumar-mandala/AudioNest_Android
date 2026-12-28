import React from 'react';
import { View, StyleSheet } from 'react-native';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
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
import ErrorBoundary from './src/components/ErrorBoundary';
import { NavigationRefContext } from './src/context/NavigationContext';

const Stack = createNativeStackNavigator();

function Root() {
  const navigationRef = useNavigationContainerRef();
  return (
    <NavigationRefContext.Provider value={navigationRef}>
    <View style={styles.root}>
      <NavigationContainer ref={navigationRef}>
        <View style={styles.nav}>
          <Stack.Navigator
            screenOptions={{
              headerStyle: { backgroundColor: '#0c0d10' },
              headerTintColor: '#fff',
              contentStyle: { backgroundColor: '#0c0d10' }
            }}
          >
            <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'AudioNest' }} />
            <Stack.Screen name="Library" component={LibraryScreen} options={{ title: 'Library' }} />
            <Stack.Screen name="Player" component={PlayerScreen} options={{ title: 'Now Playing' }} />
            <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Sign in' }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Sign up' }} />
            <Stack.Screen name="Upload" component={UploadScreen} options={{ title: 'Upload' }} />
            <Stack.Screen name="EditMedia" component={EditMediaScreen} options={{ title: 'Edit media' }} />
            <Stack.Screen name="Folders" component={FoldersScreen} options={{ title: 'Folders' }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
          </Stack.Navigator>
        </View>
        <MiniPlayer />
      </NavigationContainer>
    </View>
    </NavigationRefContext.Provider>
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
  root: { flex: 1 },
  nav: { flex: 1 }
});
