const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
// Only the Android half of expo-widgets: its main plugin also adds an iOS extension target and app group.
const withAndroidWidgets = require('expo-widgets/plugin/build/android/withAndroidWidgets').default;

const REFRESH_MS = 30 * 60 * 1000; // Android's minimum; backup for the alarm below
const RECEIVER = 'DutyWidgetRefresh';

const widget = (name, displayName, description, columns, rows) => ({
  name,
  displayName,
  description,
  android: {
    minWidth: columns * 70 - 30,
    minHeight: rows * 70 - 30,
    targetCellWidth: columns,
    targetCellHeight: rows,
    resizeMode: 'none', // a layout cannot read its own size, so each size is its own widget
    initialLayout: './src/lib/duty-widget.android.tsx',
  },
});

const widgets = [
  widget('DutySmall', 'Duty – small', 'Your duty status now', 2, 2),
  widget('DutyMedium', 'Duty – medium', 'Your shift, its progress and what comes next', 4, 2),
  widget('DutyLarge', 'Duty – large', 'Your shift, this week, next duty and reminders', 4, 4),
];

// Redraws every quarter hour: a 12-hour duty can start at any time, all other shifts and midnight fall on the hour.
// RTC (not RTC_WAKEUP) never wakes a sleeping phone; a late alarm fires as soon as the phone wakes.
const refreshKt = (androidPackage) => `package ${androidPackage}

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.widgets.ExpoWidgetsAppWidgetProvider
import java.util.Calendar

open class DutyWidgetProvider(name: String) : ExpoWidgetsAppWidgetProvider(name) {
  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    ${RECEIVER}.schedule(context)
  }
}

class ${RECEIVER} : BroadcastReceiver() {
  // Each provider schedules the next alarm when it redraws, so the alarms stop once no widget is left.
  override fun onReceive(context: Context, intent: Intent) {
    val manager = AppWidgetManager.getInstance(context)
    for (provider in listOf(${widgets.map((w) => `${w.name}Provider::class.java`).join(', ')})) {
      val ids = manager.getAppWidgetIds(ComponentName(context, provider))
      if (ids.isEmpty()) continue
      context.sendBroadcast(
        Intent(context, provider)
          .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
          .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      )
    }
  }

  companion object {
    fun schedule(context: Context) {
      val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val nextQuarter = Calendar.getInstance().apply {
        set(Calendar.MINUTE, get(Calendar.MINUTE) / 15 * 15)
        add(Calendar.MINUTE, 15)
        set(Calendar.SECOND, 1)
        set(Calendar.MILLISECOND, 0)
      }.timeInMillis
      val pending = PendingIntent.getBroadcast(
        context,
        0,
        Intent(context, ${RECEIVER}::class.java),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
        alarms.setExact(AlarmManager.RTC, nextQuarter, pending)
      } else {
        alarms.setWindow(AlarmManager.RTC, nextQuarter, 10 * 60 * 1000L, pending)
      }
    }
  }
}
`;

// Runs on the files expo-widgets generates. Registered before withAndroidWidgets because later dangerous mods run first.
const withRefreshFiles = (config) =>
  withDangerousMod(config, [
    'android',
    (config) => {
      const main = path.join(config.modRequest.platformProjectRoot, 'app/src/main');
      const androidPackage = AndroidConfig.Package.getPackage(config);
      const javaDir = path.join(main, 'java', ...androidPackage.split('.'));
      const edit = (file, from, to) => {
        const before = fs.readFileSync(file, 'utf8');
        const after = before.replace(from, to);
        if (after === before) throw new Error(`withDutyWidget: expected text not found in ${file}`);
        fs.writeFileSync(file, after);
      };

      // expo-widgets writes updatePeriodMillis="0", which never redraws on its own.
      const xmlDir = path.join(main, 'res/xml');
      const infos = fs.readdirSync(xmlDir).filter((f) => fs.readFileSync(path.join(xmlDir, f), 'utf8').includes('<appwidget-provider'));
      if (infos.length === 0) throw new Error('withDutyWidget: no widget info XML found to set the refresh time on');
      for (const f of infos) edit(path.join(xmlDir, f), /updatePeriodMillis="0"/, `updatePeriodMillis="${REFRESH_MS}"`);

      for (const w of widgets) {
        edit(path.join(javaDir, `${w.name}Provider.kt`), / : ExpoWidgetsAppWidgetProvider\(/, ' : DutyWidgetProvider(');
      }
      fs.writeFileSync(path.join(javaDir, `${RECEIVER}.kt`), refreshKt(androidPackage));

      // The app icon at 128 px; widgets load images by drawable name.
      const drawable = path.join(main, 'res/drawable-nodpi');
      fs.mkdirSync(drawable, { recursive: true });
      fs.copyFileSync(path.join(config.modRequest.projectRoot, 'assets/images/favicon.png'), path.join(drawable, 'duty_widget_icon.png'));
      return config;
    },
  ]);

const withRefreshReceiver = (config) =>
  withAndroidManifest(config, (config) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    const actions = ['BOOT_COMPLETED', 'MY_PACKAGE_REPLACED', 'TIMEZONE_CHANGED', 'TIME_SET'];
    app.receiver = [
      ...(app.receiver ?? []).filter((r) => r.$['android:name'] !== `.${RECEIVER}`),
      {
        $: { 'android:name': `.${RECEIVER}`, 'android:exported': 'false' },
        'intent-filter': [{ action: actions.map((a) => ({ $: { 'android:name': `android.intent.action.${a}` } })) }],
      },
    ];
    return config;
  });

module.exports = (config) =>
  withAndroidWidgets(withRefreshReceiver(withRefreshFiles(AndroidConfig.Permissions.withPermissions(config, ['android.permission.RECEIVE_BOOT_COMPLETED']))), {
    widgets,
  });
