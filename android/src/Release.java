package app.naturalshape.treino;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.*;

// Verified in memory before any bytes are served to the WebView.
final class Release {
    static final int LIMIT = 12 * 1024 * 1024;
    final long revision;
    final String header;
    final byte[] digest;
    final Map<String,byte[]> files = new HashMap<>();

    static PublicKey key(InputStream input) throws Exception {
        String pem = new String(read(input,4096), StandardCharsets.US_ASCII);
        byte[] der = Base64.getDecoder().decode(pem.replaceAll("-----[^-]+-----|\\s",""));
        return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(der));
    }
    Release(PublicKey key, String manifest) throws Exception {
        header = manifest.trim();
        String[] fields = header.split(" ");
        if(fields.length!=4 || !fields[0].equals("NS1") || !fields[2].matches("[a-f0-9]{64}"))
            throw new IOException("Invalid manifest");
        Signature verifier = Signature.getInstance("SHA256withRSA");
        verifier.initVerify(key);
        verifier.update(header.substring(0,header.lastIndexOf(' ')).getBytes(StandardCharsets.US_ASCII));
        if(!verifier.verify(Base64.getDecoder().decode(fields[3]))) throw new SignatureException();
        revision = Long.parseLong(fields[1]);
        digest = new byte[32];
        for(int i=0;i<32;i++) digest[i]=(byte)Integer.parseInt(fields[2].substring(2*i,2*i+2),16);
    }
    void load(byte[] bytes) throws Exception {
        if(bytes.length>LIMIT || !MessageDigest.isEqual(digest,MessageDigest.getInstance("SHA-256").digest(bytes)))
            throw new IOException("Incomplete or changed release");
        ByteArrayInputStream stream = new ByteArrayInputStream(bytes);
        while(stream.available()>0) {
            String[] entry = line(stream).split(" ");
            String name=entry[0];
            int size=Integer.parseInt(entry[1]);
            if (!name.matches("[a-zA-Z0-9_./-]+") || name.contains("..") || size<0 ||
                size>stream.available() || files.containsKey(name) || files.size()>=1500)
                throw new IOException("Invalid file");
            byte[] contents=new byte[size];
            new DataInputStream(stream).readFully(contents);
            files.put(name,contents);
        }
        String html=new String(files.get("index.html"),StandardCharsets.UTF_8);
        if (!html.contains("/assets/") || !files.containsKey("shape.bin")) throw new IOException();
    }
    static String line(InputStream stream) throws IOException {
        StringBuilder text=new StringBuilder();
        int c;
        while((c=stream.read())!='\n') {
            if(c<0 || text.length()>2048) throw new IOException();
            text.append((char)c);
        }
        return text.toString();
    }
    static byte[] read(InputStream stream,int limit) throws IOException {
        try(InputStream input=stream; ByteArrayOutputStream result=new ByteArrayOutputStream()) {
            byte[] buffer=new byte[16384];
            int n;
            while((n=input.read(buffer))!=-1) {
                if(result.size()+n>limit) throw new IOException();
                result.write(buffer,0,n);
            }
            return result.toByteArray();
        }
    }
}
