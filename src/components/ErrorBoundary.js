import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Focusable from './Focusable';
import { colors, radius } from '../theme';

export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error('ErrorBoundary', error, info); }
  retry = () => { this.setState({ hasError: false, error: null }); };
  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.msg}>{String(this.state.error?.message || this.state.error)}</Text>
          <Focusable style={styles.btn} onPress={this.retry} accessibilityRole="button">
            <Text style={styles.btnText}>Try again</Text>
          </Focusable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 8 },
  msg: { color: colors.danger, textAlign: 'center', marginBottom: 18 },
  btn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingHorizontal: 22, paddingVertical: 12 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 }
});
