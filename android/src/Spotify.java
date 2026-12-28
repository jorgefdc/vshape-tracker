package app.naturalshape.treino;

import android.content.*;
import android.media.*;
import android.media.session.*;
import org.json.*;

class Spotify {
    static MediaController session(Context context) {
        MediaSessionManager manager = context.getSystemService(MediaSessionManager.class);
        ComponentName listener = new ComponentName(context, WorkoutListener.class);
        for (MediaController c : manager.getActiveSessions(listener))
            if ("com.spotify.music".equals(c.getPackageName())) return c;
        return null;
    }
    static JSONObject info(MediaController c) throws JSONException {
        JSONObject result = new JSONObject();
        MediaMetadata m = c.getMetadata();
        PlaybackState state = c.getPlaybackState();
        if (m != null) result.put("title", m.getString(MediaMetadata.METADATA_KEY_TITLE))
            .put("artist", m.getString(MediaMetadata.METADATA_KEY_ARTIST));
        long actions = state == null ? 0 : state.getActions();
        return result.put("playing", state != null && state.getState() == PlaybackState.STATE_PLAYING)
            .put("prev", (actions & PlaybackState.ACTION_SKIP_TO_PREVIOUS) != 0)
            .put("next", (actions & PlaybackState.ACTION_SKIP_TO_NEXT) != 0);
    }
    static void control(MediaController c, String key) {
        MediaController.TransportControls controls = c.getTransportControls();
        switch (key) {
            case "play": controls.play(); break;
            case "pause": controls.pause(); break;
            case "prev": controls.skipToPrevious(); break;
            case "next": controls.skipToNext(); break;
        }
    }
}
