const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');
// Only the Android half of expo-widgets: its main plugin also adds an iOS extension target and app group.
const withAndroidWidgets = require('expo-widgets/plugin/build/android/withAndroidWidgets').default;

const REFRESH_MS = 30 * 60 * 1000; // Android's minimum

const widget = {
  name: 'DutyToday',
  displayName: 'Today’s Duty',
  description: 'Your duty today and the time it starts',
  android: {
    targetCellWidth: 3,
    targetCellHeight: 2,
    initialLayout: './src/lib/duty-widget.android.tsx',
  },
};

// expo-widgets writes updatePeriodMillis="0", which would leave yesterday's duty on screen after midnight.
// Registered before withAndroidWidgets because later dangerous mods run first.
const withRefresh = (config) =>
  withDangerousMod(config, [
    'android',
    (config) => {
      const dir = path.join(config.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      const files = fs.readdirSync(dir).filter((f) => fs.readFileSync(path.join(dir, f), 'utf8').includes('<appwidget-provider'));
      if (files.length === 0) throw new Error('withDutyWidget: no widget info XML found to set the refresh time on');
      for (const f of files) {
        const file = path.join(dir, f);
        const xml = fs.readFileSync(file, 'utf8').replace(/updatePeriodMillis="\d+"/, `updatePeriodMillis="${REFRESH_MS}"`);
        fs.writeFileSync(file, xml);
      }
      return config;
    },
  ]);

module.exports = (config) => withAndroidWidgets(withRefresh(config), { widgets: [widget] });
