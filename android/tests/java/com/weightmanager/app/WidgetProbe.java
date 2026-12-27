package com.weightmanager.app;
import java.nio.file.Files;
import java.nio.file.Path;
/** Prints what the shipped widget and reminder code decides. Arguments: pairs of document file and date. */
public class WidgetProbe {
    public static void main(String[] args) throws Exception {
        System.setOut(new java.io.PrintStream(System.out, true, "UTF-8"));
        if (args[0].equals("next-day")) {
            for (int i = 1; i < args.length; i++) System.out.println(WidgetClock.nextDay(java.time.ZonedDateTime.parse(args[i])));
            return;
        }
        for (int i = 0; i < args.length; i += 2) {
            WidgetSummary s;
            try { s = WidgetSummary.from(Files.readString(Path.of(args[i])), Files.readString(Path.of(args[i] + ".entries")), args[i + 1]); } catch (org.json.JSONException e) { s = new WidgetSummary(); }
            System.out.println(String.join("|", "" + s.available, "" + s.streak, "" + s.shields, "" + s.repair, "" + s.remaining, "" + s.water, "" + s.minutes, s.dailyDone + "/" + s.dailyTotal,
                "" + ReminderReceiver.due(s), WidgetRenderer.status(s), WidgetRenderer.remainingLabel(s, 300), ReminderReceiver.title(s),
                WidgetRenderer.feedback(s, "water"), WidgetRenderer.feedback(s, "walk")));
        }
    }
}
