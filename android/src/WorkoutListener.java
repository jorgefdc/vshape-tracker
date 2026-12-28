package app.naturalshape.treino;

import android.app.*;
import android.content.Intent;
import android.os.Bundle;
import android.service.notification.*;
import org.json.*;

// No notification callbacks, database or background collection. Read on demand.
public class WorkoutListener extends NotificationListenerService {
    static volatile WorkoutListener connected;
    @Override public void onListenerConnected() { connected = this; }
    @Override public void onListenerDisconnected() { if (connected == this) connected = null; }
    @Override public void onDestroy() { onListenerDisconnected(); super.onDestroy(); }

    private static boolean message(StatusBarNotification s) {
        Notification n = s.getNotification();
        return "com.whatsapp".equals(s.getPackageName())
            && (n.flags & Notification.FLAG_GROUP_SUMMARY) == 0
            && (Notification.CATEGORY_MESSAGE.equals(n.category) ||
                n.extras.containsKey(Notification.EXTRA_MESSAGES));
    }

    private static class Reply {
        final Notification.Action action;
        final RemoteInput input;
        Reply(Notification.Action a, RemoteInput r) { action = a; input = r; }
    }

    private static Reply find(Notification n) {
        if (n.actions == null) return null;
        for (Notification.Action a : n.actions) {
            if (a == null || a.actionIntent == null || a.getRemoteInputs() == null ||
                !"com.whatsapp".equals(a.actionIntent.getCreatorPackage())) continue;
            if (a.getSemanticAction() != Notification.Action.SEMANTIC_ACTION_REPLY &&
                a.getSemanticAction() != Notification.Action.SEMANTIC_ACTION_NONE) continue;
            for (RemoteInput input : a.getRemoteInputs())
                if (input.getAllowFreeFormInput()) return new Reply(a, input);
        }
        return null;
    }

    private static String field(Notification n, String key) {
        CharSequence value = n.extras.getCharSequence(key);
        return value == null ? "" : value.toString();
    }

    private static String id(StatusBarNotification s) {
        return s.getKey() + "#" + s.getPostTime();
    }

    JSONArray messages() throws JSONException {
        JSONArray list = new JSONArray();
        for (StatusBarNotification s : getActiveNotifications()) {
            if (!message(s)) continue;
            Notification n = s.getNotification();
            String title = field(n, Notification.EXTRA_TITLE);
            String text = field(n, Notification.EXTRA_TEXT);
            if (title.isEmpty() || text.isEmpty()) continue;
            list.put(new JSONObject().put("id", id(s)).put("title", title)
                .put("text", text).put("canReply", find(n) != null));
        }
        return list;
    }

    // Match the exact notification again after the user confirms the recipient.
    boolean submit(String key, String title, String preview, String answer)
            throws PendingIntent.CanceledException {
        for (StatusBarNotification s : getActiveNotifications()) {
            if (!message(s) || !key.equals(id(s))) continue;
            Notification n = s.getNotification();
            if (!title.equals(field(n, Notification.EXTRA_TITLE)) ||
                !preview.equals(field(n, Notification.EXTRA_TEXT))) return false;
            Reply r = find(n);
            if (r == null) return false;
            Bundle values = new Bundle();
            values.putCharSequence(r.input.getResultKey(), answer);
            Intent intent = new Intent();
            RemoteInput.addResultsToIntent(new RemoteInput[]{r.input}, intent, values);
            RemoteInput.setResultsSource(intent, RemoteInput.SOURCE_FREE_FORM_INPUT);
            r.action.actionIntent.send(this, 0, intent);
            return true;
        }
        return false;
    }
}
