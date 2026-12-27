package org.json;
import java.util.LinkedHashMap;
import java.util.Map;
/** Test stand-in with Android's documented lenient opt* behaviour. */
public class JSONObject {
    private final Map<String, Object> map = new LinkedHashMap<>();
    private String text; private int at;
    public JSONObject() { }
    public JSONObject(String json) throws JSONException {
        text = json;
        if (!(value() instanceof JSONObject o)) throw new JSONException("not an object");
        map.putAll(o.map);
    }
    public JSONObject put(String k, Object v) throws JSONException { map.put(k, v); return this; }
    public JSONObject optJSONObject(String k) { return map.get(k) instanceof JSONObject o ? o : null; }
    public JSONArray optJSONArray(String k) { return map.get(k) instanceof JSONArray a ? a : null; }
    public String optString(String k) { return optString(k, ""); }
    public String optString(String k, String d) { Object v = map.get(k); return v == null ? d : v.toString(); }
    public int optInt(String k) { return map.get(k) instanceof Double n ? n.intValue() : 0; }
    public int optInt(String key, int fallback) { return map.containsKey(key) ? optInt(key) : fallback; }
    public double optDouble(String k, double d) { return map.get(k) instanceof Double n ? n : d; }
    public boolean optBoolean(String k) { return Boolean.TRUE.equals(map.get(k)); }

    public static String quote(String s) { throw new UnsupportedOperationException(); }

    private char next() throws JSONException {
        while (at < text.length() && Character.isWhitespace(text.charAt(at))) at++;
        if (at >= text.length()) throw new JSONException("end of input");
        return text.charAt(at);
    }
    private Object value() throws JSONException {
        char c = next();
        if (c == '{') {
            JSONObject o = new JSONObject(); at++;
            while (next() != '}') { if (text.charAt(at) == ',') at++; next(); String k = string(); if (next() != ':') throw new JSONException(":"); at++; o.map.put(k, value()); }
            at++; return o;
        }
        if (c == '[') { JSONArray a = new JSONArray(); at++; while (next() != ']') { if (text.charAt(at) == ',') at++; a.items.add(value()); } at++; return a; }
        if (c == '"') return string();
        int from = at; while (at < text.length() && ",]} \n".indexOf(text.charAt(at)) < 0) at++;
        String word = text.substring(from, at);
        return switch (word) { case "true" -> true; case "false" -> false; case "null" -> null;
            default -> { try { yield Double.valueOf(word); } catch (NumberFormatException e) { throw new JSONException(word); } } };
    }
    private String string() throws JSONException {
        if (text.charAt(at) != '"') throw new JSONException("string");
        StringBuilder b = new StringBuilder(); at++;
        for (; ; at++) {
            if (at >= text.length()) throw new JSONException("end of string");
            char c = text.charAt(at);
            if (c == '"') { at++; return b.toString(); }
            if (c == '\\') { c = text.charAt(++at); if (c == 'u') { b.append((char) Integer.parseInt(text.substring(at + 1, at + 5), 16)); at += 4; } else b.append(c == 'n' ? '\n' : c == 't' ? '\t' : c); }
            else b.append(c);
        }
    }
}
