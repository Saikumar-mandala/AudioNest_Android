import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import Focusable from '../components/Focusable';
import { useTvFocused } from '../useTvFocus';
import { colors, radius } from '../theme';

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const tvFocused = useTvFocused();

  const submit = async () => {
    const mail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { setError('Enter a valid email address.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    setLoading(true);
    setError(null);
    try {
      await register(mail, password);
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.inner}>
        <View style={styles.logo}>
          <MaterialCommunityIcons name="account-music-outline" size={30} color="#fff" />
        </View>
        <Text style={styles.h1}>Create account</Text>
        <Text style={styles.sub}>Join AudioNest and enjoy your library.</Text>

        <View style={styles.inputBox}>
          <Ionicons name="mail-outline" size={18} color={colors.muted} />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        </View>
        <View style={styles.inputBox}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.muted} />
          <TextInput
            style={styles.input}
            placeholder="Password (min 6)"
            placeholderTextColor={colors.muted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        {error && <Text style={styles.err}>{error}</Text>}

        <Focusable style={styles.btn} onPress={submit} disabled={loading} activeOpacity={0.85} hasTVPreferredFocus={tvFocused}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Sign up</Text>}
        </Focusable>
        <Focusable onPress={() => navigation.navigate('Login')} style={styles.link}>
          <Text style={styles.linkText}>Already have an account? <Text style={styles.linkStrong}>Sign in</Text></Text>
        </Focusable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, padding: 24, justifyContent: 'center', width: '100%', maxWidth: 440, alignSelf: 'center' },
  logo: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
    shadowColor: colors.accent, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 8
  },
  h1: { color: colors.text, fontSize: 26, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 14, marginTop: 6, marginBottom: 24 },
  inputBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: 14, marginBottom: 12,
    borderWidth: 1, borderColor: colors.borderLight
  },
  input: { flex: 1, color: colors.text, paddingVertical: 13, fontSize: 14 },
  err: { color: colors.danger, marginBottom: 12, fontSize: 13 },
  btn: {
    backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: 15,
    alignItems: 'center', marginTop: 6,
    shadowColor: colors.accent, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  link: { marginTop: 18, alignItems: 'center' },
  linkText: { color: colors.muted, fontSize: 13 },
  linkStrong: { color: colors.accent, fontWeight: '700' }
});
