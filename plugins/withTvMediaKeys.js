// Expo config plugin for Android TV remote media keys.
// expo-audio's single AudioPlayer does not handle the Next/Previous media keys,
// so the activity forwards them to JS as "androidMediaKey" events.
const { withMainActivity } = require('@expo/config-plugins');

const IMPORT = 'import android.view.KeyEvent';
const RN_IMPORT = 'import com.facebook.react.modules.core.DeviceEventManagerModule';
const METHOD = `
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
      val action = when (event.keyCode) {
        KeyEvent.KEYCODE_MEDIA_NEXT -> "next"
        KeyEvent.KEYCODE_MEDIA_PREVIOUS -> "previous"
        KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> "forward"
        KeyEvent.KEYCODE_MEDIA_REWIND -> "rewind"
        else -> null
      }
      if (action != null) {
        val context = reactDelegate.currentReactContext
        if (context != null && context.hasActiveReactInstance()) {
          context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit("androidMediaKey", action)
          return true
        }
      }
    }
    return super.dispatchKeyEvent(event)
  }

`;

const withTvMediaKeys = (config) => {
  config = withMainActivity(config, (cfg) => {
    if (cfg.modResults.language !== 'kt') return cfg;
    let src = cfg.modResults.contents;
    if (src.includes('androidMediaKey')) return cfg;
    if (!src.includes(IMPORT)) {
      src = src.replace('import android.os.Bundle', `import android.os.Bundle\n${IMPORT}`);
    }
    if (!src.includes(RN_IMPORT)) {
      src = src.replace(IMPORT, `${IMPORT}\n${RN_IMPORT}`);
    }
    const lastBrace = src.lastIndexOf('}');
    if (lastBrace !== -1) {
      src = `${src.slice(0, lastBrace)}${METHOD}${src.slice(lastBrace)}`;
    }
    cfg.modResults.contents = src;
    return cfg;
  });
  return config;
};

module.exports = withTvMediaKeys;
