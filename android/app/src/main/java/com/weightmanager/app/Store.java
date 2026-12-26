package com.weightmanager.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.text.SimpleDateFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** One JSON document plus a few local safety copies, in the database shipped since the first release. */
final class Store extends SQLiteOpenHelper {
    private static final int DAILY_COPIES = 5;
    /** Below SQLite's 2 MB cursor window even when every character takes four bytes. */
    private static final int CHUNK = 200_000;
    private static final String DAILY = "daily-";

    Store(Context context) { super(context, "weight.db", null, 1); }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE state (id INTEGER PRIMARY KEY CHECK(id=1), json TEXT NOT NULL)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Migration required");
    }
    /** Additional tables keep the schema version, so an older release can still open the file. */
    @Override public void onOpen(SQLiteDatabase db) {
        if (db.isReadOnly()) return;
        db.execSQL("CREATE TABLE IF NOT EXISTS backup (slot TEXT PRIMARY KEY, at INTEGER NOT NULL, json TEXT NOT NULL)");
        db.execSQL("CREATE TABLE IF NOT EXISTS entry (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, kind TEXT NOT NULL)");
    }

    String read() { return readText("state", "id=1", new String[0]); }

    String readBackup(String slot) { return readText("backup", "slot=?", new String[]{slot}); }

    private String readText(String table, String where, String[] args) {
        SQLiteDatabase db = getWritableDatabase();
        StringBuilder text = new StringBuilder();
        for (int from = 1; ; from += CHUNK) {
            try (Cursor c = db.rawQuery("SELECT substr(json," + from + "," + CHUNK + ") FROM " + table + " WHERE " + where, args)) {
                if (!c.moveToFirst()) return text.toString();
                String part = c.getString(0);
                if (part == null || part.isEmpty()) return text.toString();
                text.append(part);
            }
        }
    }

    /** Save the document. Widget entries up to includedEntry are part of it, so both change together or not at all. */
    void write(String json, int includedEntry) {
        try { new JSONObject(json); } catch (JSONException e) { throw new IllegalArgumentException("Invalid JSON", e); }
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            keepDailyCopy(db);
            ContentValues values = new ContentValues();
            values.put("id", 1);
            values.put("json", json);
            if (db.insertWithOnConflict("state", null, values, SQLiteDatabase.CONFLICT_REPLACE) < 0)
                throw new IllegalStateException("Save failed");
            db.execSQL("DELETE FROM entry WHERE id<=?", new Object[]{includedEntry});
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }

    void addEntry(String kind) {
        String at = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS", Locale.US));
        getWritableDatabase().execSQL("INSERT INTO entry(at,kind) VALUES(?,?)", new Object[]{at, kind});
    }
    /** False when the app has already taken every entry. */
    boolean removeLastEntry() {
        return getWritableDatabase().delete("entry", "id=(SELECT max(id) FROM entry)", null) > 0;
    }
    String entries() {
        JSONArray list = new JSONArray();
        try (Cursor c = getWritableDatabase().rawQuery("SELECT id,at,kind FROM entry ORDER BY id", null)) {
            while (c.moveToNext())
                list.put(new JSONObject().put("id", c.getInt(0)).put("date", c.getString(1).substring(0, 10)).put("at", c.getString(1)).put("kind", c.getString(2)));
        } catch (JSONException impossible) { throw new IllegalStateException(impossible); }
        return list.toString();
    }

    /** The first save of a day keeps the document as the previous day left it. */
    private void keepDailyCopy(SQLiteDatabase db) {
        String slot = DAILY + new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        try (Cursor c = db.rawQuery("SELECT 1 FROM backup WHERE slot=?", new String[]{slot})) {
            if (c.moveToFirst()) return;
        }
        copyTo(db, slot);
        db.execSQL("DELETE FROM backup WHERE slot LIKE '" + DAILY + "%' AND slot NOT IN "
            + "(SELECT slot FROM backup WHERE slot LIKE '" + DAILY + "%' ORDER BY slot DESC LIMIT " + DAILY_COPIES + ")");
    }

    void keepBackup(String slot) { copyTo(getWritableDatabase(), slot); }

    private static void copyTo(SQLiteDatabase db, String slot) {
        db.execSQL("INSERT OR REPLACE INTO backup(slot,at,json) SELECT ?,?,json FROM state WHERE id=1",
            new Object[]{slot, System.currentTimeMillis()});
    }

    String backups() {
        JSONArray list = new JSONArray();
        try (Cursor c = getWritableDatabase().rawQuery("SELECT slot,at FROM backup ORDER BY at DESC", null)) {
            while (c.moveToNext()) list.put(new JSONObject().put("slot", c.getString(0)).put("at", c.getLong(1)));
        } catch (JSONException impossible) { throw new IllegalStateException(impossible); }
        return list.toString();
    }
}
