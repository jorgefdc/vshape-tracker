package app.naturalshape.treino;

import android.content.Context;
import android.util.AtomicFile;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.PublicKey;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

final class Updates {
    private static final String HOST = "https://vshape-tracker.vercel.app/";
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Context app;
    private final AtomicFile stored;
    private final android.content.SharedPreferences state;
    volatile Release latest;
    volatile Release active;
    volatile long bundled;
    volatile String status = "Verificando atualizações…";

    Updates(Context context) {
        app = context.getApplicationContext();
        stored = new AtomicFile(new File(app.getFilesDir(),"interface-v1"));
        state = app.getSharedPreferences("ui-version",Context.MODE_PRIVATE);
    }

    private byte[] download(String path,int limit) throws Exception {
        HttpsURLConnection c=(HttpsURLConnection)new URL(HOST+path).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);
        c.setConnectTimeout(4000);
        c.setReadTimeout(6500);
        c.setRequestProperty("Cache-Control","no-cache");
        try {
            if(c.getResponseCode()!=200) throw new IOException();
            return Release.read(c.getInputStream(),limit);
        } finally { c.disconnect(); }
    }

    private long floor() {
        return Math.max(bundled,Math.max(state.getLong("rejected",0),state.getLong("accepted",0)));
    }
    private void local(PublicKey key) throws Exception {
        bundled = new Release(key,new String(Release.read(app.getAssets().open("ns-ui.txt"),2048),
            StandardCharsets.US_ASCII)).revision;
        try (InputStream in = new BufferedInputStream(stored.openRead())) {
            Release candidate = new Release(key,Release.line(in));
            if(candidate.revision>bundled && candidate.revision>=floor() &&
                    candidate.revision>state.getLong("rejected",0)) {
                candidate.load(Release.read(in,Release.LIMIT));
                latest=candidate;
            }
        } catch(Exception missing) { /* Bundled assets remain available. */ }
    }

    private void save(Release next,byte[] bytes) throws IOException {
        FileOutputStream out=stored.startWrite();
        try {
            out.write((next.header+"\n").getBytes(StandardCharsets.US_ASCII));
            out.write(bytes);
            stored.finishWrite(out);
        } catch(IOException error) {
            stored.failWrite(out);
            throw error;
        }
    }
    void check(boolean initial,Runnable done) {
        status="Verificando atualizações…";
        worker.execute(()->{
            try {
                PublicKey key=Release.key(app.getAssets().open("ui-public.pem"));
                if(initial || bundled==0) local(key);
                Release next=new Release(key,new String(download("ns-ui.txt",2048),StandardCharsets.US_ASCII));
                if(next.revision>=floor() && next.revision>bundled && next.revision>state.getLong("rejected",0) && (latest==null || next.revision>latest.revision)) {
                    byte[] bytes=download("ns-ui.bin?v="+next.revision,Release.LIMIT);
                    next.load(bytes);
                    save(next,bytes);
                    latest=next;
                }
                status=next.revision<=state.getLong("rejected",0)?"Usando versão de segurança":"Interface atualizada";
            } catch(Exception error) { status="Versão local · nova tentativa na próxima abertura"; }
            done.run();
        });
    }
    boolean pending() { return latest!=null && latest!=active; }
    void accepted() {
        if(active!=null) state.edit().putLong("accepted",active.revision).apply();
    }
    void reject() {
        Release bad=active;
        if(bad==null) return;
        state.edit().putLong("rejected",bad.revision).apply();
        if(latest==bad) latest=null;
        active=null;
        status="Usando versão de segurança";
    }
    InputStream open(String path) throws IOException {
        Release selected=active;
        if(selected==null) return app.getAssets().open(path);
        byte[] contents=selected.files.get(path);
        if(contents==null) throw new FileNotFoundException();
        return new ByteArrayInputStream(contents);
    }
}
