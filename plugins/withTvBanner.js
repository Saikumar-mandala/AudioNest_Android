// Expo config plugin for Android TV.
// Adds the TV banner to the launcher activity and declares that the app
// works on TVs without a touchscreen. Phone behavior stays the same.
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const BANNER_NAME = 'tv_banner';

const withTvBanner = (config) => {
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;

    manifest['uses-feature'] = manifest['uses-feature'] || [];
    const addFeature = (name, required) => {
      const exists = manifest['uses-feature'].some((f) => f?.$?.['android:name'] === name);
      if (!exists) {
        manifest['uses-feature'].push({ $: { 'android:name': name, 'android:required': required } });
      }
    };
    addFeature('android.software.leanback', 'false');
    addFeature('android.hardware.touchscreen', 'false');

    const application = manifest.application?.[0];
    const activities = application?.activity || [];
    const main = activities.find((a) => String(a?.$?.['android:name'] || '').endsWith('.MainActivity')) || activities[0];
    if (main) {
      main.$['android:banner'] = `@drawable/${BANNER_NAME}`;
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const src = path.join(cfg.modRequest.projectRoot, 'assets', 'tv-banner.png');
      if (fs.existsSync(src)) {
        const resDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
        for (const dir of ['drawable-xhdpi', 'drawable']) {
          const destDir = path.join(resDir, dir);
          fs.mkdirSync(destDir, { recursive: true });
          fs.copyFileSync(src, path.join(destDir, `${BANNER_NAME}.png`));
        }
      }
      return cfg;
    }
  ]);

  return config;
};

module.exports = withTvBanner;
