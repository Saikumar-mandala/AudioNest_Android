import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from './src/context/AuthContext';
import { PlayerProvider } from './src/context/PlayerContext';
import HomeScreen from './src/screens/HomeScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import LoginScreen from './src/screens/LoginScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <PlayerProvider>
            <NavigationContainer>
              <StatusBar style="light" />
              <Stack.Navigator
                screenOptions={{
                  headerStyle: { backgroundColor: '#0c0d10' },
                  headerTintColor: '#fff',
                  contentStyle: { backgroundColor: '#0c0d10' }
                }}
              >
                <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'AudioNest' }} />
                <Stack.Screen name="Player" component={PlayerScreen} options={{ title: 'Now Playing' }} />
                <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Sign in' }} />
              </Stack.Navigator>
            </NavigationContainer>
          </PlayerProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
