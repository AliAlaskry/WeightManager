package com.weightmanager.app;
import java.nio.file.Files;
import java.nio.file.Path;
/** Prints what the shipped widget and reminder code decides. Arguments: pairs of document file and date. */
public class WidgetProbe {
    public static void main(String[] args) throws Exception {
        System.setOut(new java.io.PrintStream(System.out, true, "UTF-8"));
        for (int i = 0; i < args.length; i += 2) {
            WidgetSummary s;
            try { s = WidgetSummary.from(Files.readString(Path.of(args[i])), args[i + 1]); } catch (org.json.JSONException e) { s = new WidgetSummary(); }
            System.out.println(String.join("|", "" + s.available, "" + s.streak, "" + s.shields, "" + s.repair, "" + s.remaining, "" + s.water, "" + s.todayXp,
                "" + ReminderReceiver.due(s), WidgetRenderer.status(s), WidgetRenderer.remaining(s), ReminderReceiver.title(s)));
        }
    }
}
