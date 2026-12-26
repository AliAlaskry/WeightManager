package org.json;
import java.util.ArrayList;
import java.util.List;
/** Test stand-in: android.jar has only empty bodies outside a device. */
public class JSONArray {
    final List<Object> items = new ArrayList<>();
    public JSONArray() { }
    public JSONArray(String json) throws JSONException { items.addAll(new JSONObject("{\"a\":" + json + "}").optJSONArray("a").items); }
    public int length() { return items.size(); }
    public JSONObject optJSONObject(int i) { return i < items.size() && items.get(i) instanceof JSONObject o ? o : null; }
    public JSONArray put(Object o) { items.add(o); return this; }
}
