package com.weightmanager.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONObject;

final class Store extends SQLiteOpenHelper {
    Store(Context context) { super(context, "weight.db", null, 1); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE state (id INTEGER PRIMARY KEY CHECK(id=1), json TEXT NOT NULL)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Migration required");
    }
    String read() {
        try (Cursor c = getReadableDatabase().rawQuery("SELECT json FROM state WHERE id=1", null)) {
            return c.moveToFirst() ? c.getString(0) : "";
        }
    }
    void write(String json) {
        try { new JSONObject(json); } catch (Exception e) { throw new IllegalArgumentException("Invalid JSON", e); }
        ContentValues values = new ContentValues();
        values.put("id", 1); values.put("json", json);
        if (getWritableDatabase().insertWithOnConflict("state", null, values, SQLiteDatabase.CONFLICT_REPLACE) < 0)
            throw new IllegalStateException("Save failed");
    }
}
