package app.naturalshape.treino;

import android.app.*;
import android.content.*;
import android.media.session.MediaController;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public class Main extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private WebView web;
    private Updates updates;
    private boolean started, ready;
    private long checkedAt;
    private int generation;
    private void loadInterface() {
        if(isDestroyed() || isFinishing()) return;
        started=true;
        ready=false;
        updates.active=updates.latest;
        int current=++generation;
        web.loadUrl(ROOT);
        if(updates.active!=null) web.postDelayed(()->{
            if(current==generation && !ready && !isDestroyed()) {
                updates.reject();
                loadInterface();
            }
        },12000);
    }
    private void check(boolean first) {
        checkedAt=android.os.SystemClock.elapsedRealtime();
        updates.check(first,()->runOnUiThread(()->{
            if(isDestroyed() || isFinishing()) return;
            if(!started) loadInterface();
            else if(updates.pending() && visible && ready)
                web.evaluateJavascript("window.nsApplyIfIdle?.()",null);
        }));
    }
    private volatile boolean visible;
    private ValueCallback<Uri[]> picker;
    private String export;
    private static final int PICK = 11, SAVE = 12;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        updates = new Updates(this);
        web = new WebView(this);
        web.setBackgroundColor(0xff10110f);
        setContentView(web);
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        WebSettings prefs = web.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setBlockNetworkLoads(true);
        prefs.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri uri = r.getUrl();
                if (uri.toString().startsWith(ROOT)) {
                    String path = uri.getPath().substring(1);
                    if (path.isEmpty()) path = "index.html";
                    if (path.matches("[a-zA-Z0-9_./-]+") && !path.contains("..")) {
                        String ext = path.substring(path.lastIndexOf('.')+1);
                        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                        if ("js".equals(ext)) mime = "application/javascript";
                        if ("svg".equals(ext)) mime = "image/svg+xml";
                        if (mime == null) mime = "application/octet-stream";
                        try {
                            WebResourceResponse result=new WebResourceResponse(mime,null,updates.open(path));
                            java.util.Map<String,String> headers=new java.util.HashMap<>();
                            headers.put("Cache-Control","no-store");
                            headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
                            result.setResponseHeaders(headers);
                            return result;
                        } catch (IOException missing) { }
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,null);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri uri = r.getUrl();
                if (ROOT.equals(uri.toString()) && r.isForMainFrame()) return false;
                if (r.isForMainFrame() && r.hasGesture() && "https".equals(uri.getScheme())
                        && !uri.toString().startsWith(ROOT)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException ignored) { toast("Nenhum navegador disponível."); }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                boolean audio = java.util.Arrays.toString(p.getAcceptTypes()).contains("audio");
                i.setType(audio ? "audio/*" : "*/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(i,PICK); }
                catch (ActivityNotFoundException e) { picker.onReceiveValue(null); picker = null; }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(),"NaturalAndroid");
        check(true);
        web.postDelayed(()->{ if(!started) loadInterface(); },1400);
    }
    @Override protected void onResume() {
        super.onResume();
        visible = true;
        web.onResume();
        if(started && ready && updates.pending()) web.evaluateJavascript("window.nsApplyIfIdle?.()",null);
        else if(started && android.os.SystemClock.elapsedRealtime()-checkedAt>60000) check(false);
    }
    @Override protected void onPause() {
        visible = false;
        web.onPause();
        super.onPause();
    }
    @Override protected void onDestroy() {
        web.removeJavascriptInterface("NaturalAndroid");
        web.destroy();
        super.onDestroy();
    }
    private boolean unlocked() {
        return visible && !getSystemService(KeyguardManager.class).isDeviceLocked();
    }
    private boolean granted() {
        return getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(
            new ComponentName(this,WorkoutListener.class));
    }
    private void toast(String message) {
        android.widget.Toast.makeText(this,message,android.widget.Toast.LENGTH_LONG).show();
    }
    private class Bridge {
        @JavascriptInterface public void ready() {
            runOnUiThread(()->{
                ready=true;
                updates.accepted();
                if(visible && updates.pending()) web.evaluateJavascript("window.nsApplyIfIdle?.()",null);
            });
        }
        @JavascriptInterface public String uiStatus() {
            return updates.pending()?"Atualização pronta":updates.status;
        }
        @JavascriptInterface public void applyUI() {
            runOnUiThread(()->{if(visible && updates.pending() && picker==null && export==null) loadInterface();});
        }
        @JavascriptInterface public void settings() {
            runOnUiThread(() -> {
                if (!unlocked()) return;
                try { startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); }
                catch (ActivityNotFoundException e) { toast("Procure Acesso a notificações nos ajustes do Android."); }
            });
        }
        @JavascriptInterface public void privacy(boolean active) {
            runOnUiThread(() -> {
                if (active) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }
        @JavascriptInterface public String snapshot(boolean music, boolean chat) {
            if (!unlocked() || !granted()) return "{}";
            try {
                JSONObject data = new JSONObject().put("access",true);
                WorkoutListener current = WorkoutListener.connected;
                if (chat && current != null) data.put("messages",current.messages());
                if (music) {
                    MediaController c = Spotify.session(Main.this);
                    if (c != null) data.put("spotify", Spotify.info(c));
                }
                return data.toString();
            } catch (Exception e) { return "{\"error\":true}"; }
        }
        @JavascriptInterface public void control(String command) {
            if (!unlocked() || !granted()) return;
            try {
                MediaController c = Spotify.session(Main.this);
                if (c != null) Spotify.control(c, command);
            } catch (RuntimeException ignored) { }
        }
        @JavascriptInterface public void reply(String id, String title, String preview, String text) {
            runOnUiThread(() -> {
                if (!unlocked() || !granted() || text.trim().isEmpty() || text.length()>500) return;
                AlertDialog dialog = new AlertDialog.Builder(Main.this)
                    .setTitle("Responder no WhatsApp?")
                    .setMessage("Conversa\n" + title + "\n\nSua resposta\n" + text)
                    .setNegativeButton("Cancelar",null)
                    .setPositiveButton("Enviar",(d,which) -> {
                        WorkoutListener current = WorkoutListener.connected;
                        try {
                            if (unlocked() && granted() && current != null &&
                                    current.submit(id,title,preview,text)) {
                                toast("Resposta encaminhada ao WhatsApp.");
                                return;
                            }
                        } catch (Exception ignored) { }
                        toast("A notificação mudou ou não aceita resposta. Confira no WhatsApp.");
                    }).create();
                dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                dialog.show();
            });
        }
        @JavascriptInterface public void save(String json) {
            runOnUiThread(() -> {
                if (!unlocked() || export != null) return;
                export = json;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE,"natural-shape-backup.json");
                try { startActivityForResult(intent,SAVE); }
                catch (ActivityNotFoundException e) { export = null; toast("Escolha um gerenciador de arquivos."); }
            });
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request==PICK && picker!=null) {
            Uri[] files = null;
            if (result==RESULT_OK && data!=null) {
                if (data.getClipData()!=null) {
                    ClipData clip = data.getClipData();
                    files = new Uri[clip.getItemCount()];
                    for(int i=0;i<files.length;i++) files[i]=clip.getItemAt(i).getUri();
                } else if (data.getData()!=null) files = new Uri[]{data.getData()};
            }
            picker.onReceiveValue(files);
            picker=null;
        }
        if (request==SAVE) {
            String json = export;
            export=null;
            if (result!=RESULT_OK || data==null) return;
            if (json==null) { toast("Exporte novamente o backup."); return; }
            new Thread(() -> {
                try {
                    try (OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")) {
                        out.write(json.getBytes(StandardCharsets.UTF_8));
                    }
                    runOnUiThread(() -> toast("Backup salvo."));
                } catch (Exception e) { runOnUiThread(() -> toast("Falha ao salvar o arquivo.")); }
            }).start();
        }
    }
}
